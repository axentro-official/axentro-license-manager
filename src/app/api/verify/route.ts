import { NextRequest, NextResponse } from 'next/server'
import { db, dbReady } from '@/lib/db'
import { normalizeKey, timeLeftParts, runMaintenance, addLog, verifyPassword, getLmSetting } from '@/lib/lm'
import { rateLimit, sweepIfNeeded, clientIp } from '@/lib/rate-limit'
import { lookupGeo, parseUserAgent, safeField, isPrivateIp } from '@/lib/device'
import type { Prisma } from '@prisma/client'

// ============================================================
// AXENTRO — نقطة التحقق الموحدة لكل المشاريع
// بديل رابط Google Apps Script القديم: رابط واحد لكل البرامج
// محمي: 120 طلب/دقيقة لكل IP (كافٍ للبرامج الحقيقية، يمنع الفيضان)
// ============================================================
// المنطق:
// - المفتاح غير موجود        → { status: "invalid" }
// - موقوف إداريًا            → { status: "suspended" }
// - أول تفعيل (بلا بصمة)     → يُقفل على بصمة الجهاز → active
// - بصمة مختلفة              → { status: "locked" } (منع إعادة استخدام المفتاح)
// - انتهت المدة              → { status: "expired" }
// - ساري                     → { status: "active", days/hours/minutes_left }
//
// إضافةً لذلك يُسجّل مع كل تحقق: IP + الدولة + المدينة + نوع الجهاز
// + النظام + المتصفح + الشاشة + المنطقة الزمنية + اللغة — كلها
// تظهر حرفيًا داخل لوحة إدارة التراخيص (لقطة + سجل VerifyEvent)
// ============================================================

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS })
}

interface ExtraDevice {
  screen?: string | null
  tz?: string | null
  lang?: string | null
  /** User-Agent جهاز العميل الحقيقي — تمرره البرامج اللي بتتحقق عبر بروكسي سيرفر */
  ua?: string | null
  /** IP جهاز العميل الحقيقي — تمرره البرامج اللي بتتحقق عبر بروكسي سيرفر */
  ip?: string | null
}

async function handleVerify(
  keyRaw: string,
  fpRaw: string,
  extra: ExtraDevice,
  ip: string,
  ua: string
) {
  const key = normalizeKey(keyRaw ?? '')
  const fp = (fpRaw ?? '').trim().slice(0, 200)
  if (!key) {
    return NextResponse.json(
      { status: 'error', message: 'Key missing' },
      { status: 400, headers: CORS }
    )
  }

  // التأكد من وجود الجداول ثم صيانة خفيفة
  await dbReady()
  await runMaintenance()

  const license = await db.license.findUnique({
    where: { key },
    include: { project: { select: { name: true } } },
  })
  const now = new Date()
  const serverTime = now.toISOString()

  if (!license) {
    return NextResponse.json({ status: 'invalid', server_time: serverTime }, { headers: CORS })
  }

  // ---------- بيانات الجهاز (من الطلب نفسه) ----------
  // البرامج اللي بتتحقق عبر بروكسي سيرفر (زجاجه هوم مثلًا) بتمرر UA و IP جهاز
  // العميل الحقيقي في الجسم — بنفضّلهم على ترويسات الطلب الواصل للسيرفر
  const uaHint = safeField(extra.ua, 300)
  const ipHint = safeField(extra.ip, 60)
  const ipReal = ipHint && !isPrivateIp(ipHint) ? ipHint : ip
  const uaReal = uaHint ?? ua
  const dev = parseUserAgent(uaReal)
  const geo = await lookupGeo(ipReal)
  const ipSafe = ipReal === 'unknown' ? null : ipReal.slice(0, 60)
  const devSnapshot: Prisma.LicenseUpdateInput = {
    deviceIp: ipSafe,
    deviceCountry: geo.country,
    deviceCity: geo.city,
    deviceOs: dev.os,
    deviceBrowser: dev.browser,
    deviceType: dev.deviceType,
    deviceScreen: safeField(extra.screen),
    deviceTz: safeField(extra.tz),
    deviceLang: safeField(extra.lang),
  }
  const eventData = {
    ip: ipSafe,
    country: geo.country,
    city: geo.city,
    os: dev.os,
    browser: dev.browser,
    deviceType: dev.deviceType,
    screen: safeField(extra.screen),
    tz: safeField(extra.tz),
    lang: safeField(extra.lang),
    userAgent: uaReal ? uaReal.slice(0, 300) : null,
  }
  const recordEvent = (result: string) =>
    db.verifyEvent.create({ data: { licenseId: license.id, result, ...eventData } })
  // آخر تحقق سابق (قبل التحديث) — يُستخدم لتخفيف السجل
  const lastAt = license.lastVerifyAt?.getTime() ?? 0

  if (license.status === 'Suspended') {
    await db.license.update({ where: { id: license.id }, data: devSnapshot })
    await recordEvent('suspended')
    return NextResponse.json(
      { status: 'suspended', client: license.clientName, server_time: serverTime },
      { headers: CORS }
    )
  }

  // ---------- قفل بصمة الجهاز ----------
  if (fp) {
    if (!license.deviceFp) {
      // أول تفعيل: قفل على هذا الجهاز
      await db.license.update({
        where: { id: license.id },
        data: {
          deviceFp: fp,
          deviceBoundAt: now,
          lastDevice: fp,
          lastVerifyAt: now,
          activations: { increment: 1 },
          ...devSnapshot,
        },
      })
      await addLog(license.id, 'device_bound', 'قُفل الترخيص على أول جهاز يفعّله')
      await recordEvent('active')
    } else if (license.deviceFp !== fp) {
      // جهاز مختلف: منع الاستخدام (بدون كشف تفاصيل)
      await db.license.update({
        where: { id: license.id },
        data: { lastDevice: fp, lastVerifyAt: now, ...devSnapshot },
      })
      await addLog(license.id, 'device_denied', 'محاولة تحقق من جهاز غير مقفول عليه')
      await recordEvent('locked')
      return NextResponse.json(
        {
          status: 'locked',
          client: license.clientName,
          message: 'المفتاح مرتبط بجهاز آخر — تواصل مع إدارة Axentro',
          server_time: serverTime,
        },
        { headers: CORS }
      )
    } else {
      // نفس الجهاز: تحقق طبيعي
      await db.license.update({
        where: { id: license.id },
        data: { lastVerifyAt: now, ...devSnapshot },
      })
      // تقليل تضخم السجل: حدث تحقق مرة كل دقيقة، وسجل النشاط مرة كل 30 دقيقة
      if (now.getTime() - lastAt > 60_000) await recordEvent('active')
      if (now.getTime() - lastAt > 30 * 60000) {
        await addLog(license.id, 'verified', 'تحقق ناجح من الجهاز المقفول')
      }
    }
  } else {
    // تحقق بدون بصمة (اختبار) — نحدّث اللقطة ونسجّل الحدث بتخفيف
    if (now.getTime() - lastAt > 60_000) {
      await db.license.update({ where: { id: license.id }, data: devSnapshot })
      await recordEvent('active')
    }
  }

  // ---------- الحالة والمدة المتبقية ----------
  const endsIso = license.endDate ? license.endDate.toISOString() : null

  if (license.durationUnit === 'lifetime' || !license.endDate) {
    return NextResponse.json(
      {
        status: 'active',
        client: license.clientName,
        project: license.project.name,
        is_lifetime: true,
        days_left: -1,
        hours_left: 0,
        minutes_left: 0,
        ends: null,
        expires_at: null,
        server_time: serverTime,
      },
      { headers: CORS }
    )
  }

  const left = timeLeftParts(license.endDate, now)
  if (left.totalMs <= 0) {
    if (license.status === 'Active') {
      await db.license.update({ where: { id: license.id }, data: { status: 'Expired', ...devSnapshot } })
      await addLog(license.id, 'expired', 'تحويل تلقائي عند التحقق')
      await recordEvent('expired')
    } else if (now.getTime() - lastAt > 60_000) {
      await db.license.update({ where: { id: license.id }, data: { lastVerifyAt: now, ...devSnapshot } })
      await recordEvent('expired')
    }
    return NextResponse.json(
      {
        status: 'expired',
        client: license.clientName,
        project: license.project.name,
        is_lifetime: false,
        days_left: 0,
        hours_left: 0,
        minutes_left: 0,
        ends: endsIso,
        expires_at: license.endDate.toISOString(),
        server_time: serverTime,
      },
      { headers: CORS }
    )
  }

  return NextResponse.json(
    {
      status: 'active',
      client: license.clientName,
      project: license.project.name,
      is_lifetime: false,
      days_left: left.days,
      hours_left: left.hours,
      minutes_left: left.minutes,
      ends: endsIso,
      expires_at: license.endDate.toISOString(),
      server_time: serverTime,
    },
    { headers: CORS }
  )
}

export async function GET(req: NextRequest) {
  try {
    sweepIfNeeded()
    const rl = rateLimit(`verify:${clientIp(req)}`, 120, 60000)
    if (!rl.ok) {
      return NextResponse.json(
        { status: 'error', message: 'rate_limited' },
        { status: 429, headers: { ...CORS, 'Retry-After': String(rl.retryAfterSec) } }
      )
    }
    const sp = req.nextUrl.searchParams
    return await handleVerify(
      sp.get('key') ?? '',
      sp.get('fp') ?? '',
      {
        screen: sp.get('screen'),
        tz: sp.get('tz'),
        lang: sp.get('lang'),
        ua: sp.get('ua'),
        ip: sp.get('ip'),
      },
      clientIp(req),
      req.headers.get('user-agent') ?? ''
    )
  } catch (e) {
    console.error('[verify] GET failed:', e)
    return NextResponse.json({ status: 'error' }, { status: 500, headers: CORS })
  }
}

export async function POST(req: NextRequest) {
  try {
    sweepIfNeeded()
    const ip = clientIp(req)
    const rl = rateLimit(`verify:${ip}`, 120, 60000)
    if (!rl.ok) {
      return NextResponse.json(
        { status: 'error', message: 'rate_limited' },
        { status: 429, headers: { ...CORS, 'Retry-After': String(rl.retryAfterSec) } }
      )
    }
    const body = await req.json().catch(() => ({}))

    // ---------- توافق مع البرامج القديمة: فحص باسورد الأدمن (زر الطوارئ) ----------
    // نفس doPost verifyAdmin في Apps Script — بحد أقصى 10 محاولات/دقيقة لكل IP
    if (body && String(body.action ?? '') === 'verifyAdmin') {
      const rlAdmin = rateLimit(`verify-admin:${ip}`, 10, 60000)
      if (!rlAdmin.ok) {
        return NextResponse.json({ valid: false }, { status: 429, headers: { ...CORS, 'Retry-After': String(rlAdmin.retryAfterSec) } })
      }
      try {
        await dbReady()
        const setting = await getLmSetting()
        const ok = await verifyPassword(String(body.password ?? ''), setting.passwordHash)
        return NextResponse.json({ valid: ok }, { headers: CORS })
      } catch (e) {
        console.error('[verify] verifyAdmin failed:', e)
        return NextResponse.json({ valid: false }, { headers: CORS })
      }
    }

    return await handleVerify(
      String(body?.key ?? ''),
      String(body?.fp ?? ''),
      {
        screen: body?.screen ? String(body.screen) : null,
        tz: body?.tz ? String(body.tz) : null,
        lang: body?.lang ? String(body.lang) : null,
        ua: body?.ua ? String(body.ua) : null,
        ip: body?.ip ? String(body.ip) : null,
      },
      ip,
      req.headers.get('user-agent') ?? ''
    )
  } catch (e) {
    console.error('[verify] POST failed:', e)
    return NextResponse.json({ status: 'error' }, { status: 500, headers: CORS })
  }
}
