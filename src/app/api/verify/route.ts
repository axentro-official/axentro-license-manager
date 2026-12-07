import { NextRequest, NextResponse, after } from 'next/server'
import { db, dbReady } from '@/lib/db'
import { normalizeKey, timeLeftParts, runMaintenance, addLog, checkAdminPassword } from '@/lib/lm'
import { rateLimit, sweepIfNeeded, clientIp } from '@/lib/rate-limit'
import { lookupGeo, parseUserAgent, safeField, isPrivateIp } from '@/lib/device'
import { signResponse } from '@/lib/lm-sign'
import { isLmAuthed } from '@/lib/lm-session'
import { maybeCheckAlerts } from '@/lib/lm-email'
import type { Prisma } from '@prisma/client'

// نقطة التحقق الموحدة لكل برامج Axentro.
// - البصمة إلزامية: كل ترخيص يُقفل على أول جهاز يفعّله، وأي جهاز آخر يُرفض (locked).
// - كل رد موقّع Ed25519 (sig) ويشمل nonce اللي بعته البرنامج، فلا يمكن تزييف الرد أو إعادة استخدامه.
// - حد 120 طلب/دقيقة لكل IP.

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Cache-Control': 'no-store',
}

const FP_MIN = 4
const FP_MAX = 200

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS })
}

interface ExtraDevice {
  screen?: string | null
  tz?: string | null
  lang?: string | null
  /** User-Agent جهاز العميل الحقيقي (للبرامج اللي بتتحقق عبر بروكسي سيرفر) */
  ua?: string | null
  /** IP جهاز العميل الحقيقي (للبرامج اللي بتتحقق عبر بروكسي سيرفر) */
  ip?: string | null
}

type VerifyBody = Record<string, unknown> & { status: string; expires_at?: string | null }

async function reply(
  body: VerifyBody,
  ctx: { key: string; fp: string; nonce: string; serverTime: string },
  httpStatus = 200
) {
  const out: Record<string, unknown> = { ...body, server_time: ctx.serverTime, nonce: ctx.nonce || null }
  try {
    out.sig = await signResponse({
      key: ctx.key,
      fp: ctx.fp,
      status: body.status,
      expiresAt: (body.expires_at as string | null | undefined) ?? null,
      serverTime: ctx.serverTime,
      nonce: ctx.nonce,
    })
    out.sig_alg = 'ed25519'
  } catch (e) {
    console.error('[verify] signing failed:', e)
  }
  return NextResponse.json(out, { status: httpStatus, headers: CORS })
}

async function handleVerify(
  keyRaw: string,
  fpRaw: string,
  nonceRaw: string,
  extra: ExtraDevice,
  ip: string,
  ua: string
) {
  const key = normalizeKey(keyRaw ?? '')
  const fp = (fpRaw ?? '').trim().slice(0, FP_MAX)
  const nonce = (nonceRaw ?? '').trim().slice(0, 100)
  const serverTime = new Date().toISOString()
  const ctx = { key, fp, nonce, serverTime }

  if (!key) {
    return NextResponse.json({ status: 'error', message: 'Key missing' }, { status: 400, headers: CORS })
  }
  if (fp.length < FP_MIN) {
    return reply({ status: 'error', message: 'device_fingerprint_required' }, ctx, 400)
  }

  await dbReady()
  await runMaintenance()
  // فحص تنبيهات الانتهاء في الخلفية بعد إرسال الرد (محدود بمرة كل 30 دقيقة)
  after(() => maybeCheckAlerts())

  const license = await db.license.findUnique({
    where: { key },
    include: { project: { select: { name: true } } },
  })
  const now = new Date()

  if (!license) {
    return reply({ status: 'invalid' }, ctx)
  }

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
  const lastAt = license.lastVerifyAt?.getTime() ?? 0

  if (license.status === 'Suspended') {
    await db.license.update({ where: { id: license.id }, data: devSnapshot })
    await recordEvent('suspended')
    return reply({ status: 'suspended', client: license.clientName }, ctx)
  }

  if (!license.deviceFp) {
    // أول تفعيل: قفل ذري على هذا الجهاز. الشرط deviceFp=null يمنع جهازين من القفل في نفس اللحظة.
    const bound = await db.license.updateMany({
      where: { id: license.id, deviceFp: null },
      data: {
        deviceFp: fp,
        deviceBoundAt: now,
        lastDevice: fp,
        lastVerifyAt: now,
        activations: { increment: 1 },
      },
    })
    const fresh = bound.count === 1 ? null : await db.license.findUnique({ where: { id: license.id }, select: { deviceFp: true } })
    if (bound.count === 1 || fresh?.deviceFp === fp) {
      await db.license.update({ where: { id: license.id }, data: devSnapshot })
      if (bound.count === 1) await addLog(license.id, 'device_bound', 'قُفل الترخيص على أول جهاز يفعّله')
      await recordEvent('active')
    } else {
      await addLog(license.id, 'device_denied', 'محاولة تفعيل متزامنة من جهاز آخر')
      await recordEvent('locked')
      return reply(
        { status: 'locked', client: license.clientName, message: 'المفتاح مرتبط بجهاز آخر، تواصل مع إدارة Axentro' },
        ctx
      )
    }
  } else if (license.deviceFp !== fp) {
    await db.license.update({
      where: { id: license.id },
      data: { lastDevice: fp, lastVerifyAt: now, ...devSnapshot },
    })
    await addLog(license.id, 'device_denied', 'محاولة تحقق من جهاز غير مقفول عليه')
    await recordEvent('locked')
    return reply(
      { status: 'locked', client: license.clientName, message: 'المفتاح مرتبط بجهاز آخر، تواصل مع إدارة Axentro' },
      ctx
    )
  } else {
    await db.license.update({ where: { id: license.id }, data: { lastVerifyAt: now, ...devSnapshot } })
    if (now.getTime() - lastAt > 60_000) await recordEvent('active')
    if (now.getTime() - lastAt > 30 * 60000) {
      await addLog(license.id, 'verified', 'تحقق ناجح من الجهاز المقفول')
    }
  }

  const endsIso = license.endDate ? license.endDate.toISOString() : null

  if (license.durationUnit === 'lifetime' || !license.endDate) {
    return reply(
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
      },
      ctx
    )
  }

  const left = timeLeftParts(license.endDate, now)
  if (left.totalMs <= 0) {
    if (license.status === 'Active') {
      await db.license.update({ where: { id: license.id }, data: { status: 'Expired' } })
      await addLog(license.id, 'expired', 'تحويل تلقائي عند التحقق')
      await recordEvent('expired')
    } else if (now.getTime() - lastAt > 60_000) {
      await recordEvent('expired')
    }
    return reply(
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
      },
      ctx
    )
  }

  return reply(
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
    },
    ctx
  )
}

function limited(retryAfterSec: number) {
  return NextResponse.json(
    { status: 'error', message: 'rate_limited' },
    { status: 429, headers: { ...CORS, 'Retry-After': String(retryAfterSec) } }
  )
}

// فحص للمدير فقط من داخل اللوحة: يعرض حالة المفتاح بدون قفل جهاز ولا تسجيل حدث
async function adminTest(keyRaw: string) {
  const key = normalizeKey(keyRaw)
  if (!key) return NextResponse.json({ status: 'error', message: 'Key missing' }, { status: 400, headers: CORS })
  await dbReady()
  const l = await db.license.findUnique({ where: { key }, include: { project: { select: { name: true } } } })
  const base = { test: true, server_time: new Date().toISOString() }
  if (!l) return NextResponse.json({ ...base, status: 'invalid' }, { headers: CORS })
  const left = l.endDate ? timeLeftParts(l.endDate, new Date()) : null
  const status =
    l.status === 'Suspended' ? 'suspended' : l.endDate && left && left.totalMs <= 0 ? 'expired' : 'active'
  return NextResponse.json(
    {
      ...base,
      status,
      client: l.clientName,
      project: l.project.name,
      device_locked: Boolean(l.deviceFp),
      is_lifetime: l.durationUnit === 'lifetime' || !l.endDate,
      days_left: left ? Math.max(0, left.days) : -1,
      hours_left: left ? Math.max(0, left.hours) : 0,
      minutes_left: left ? Math.max(0, left.minutes) : 0,
      expires_at: l.endDate ? l.endDate.toISOString() : null,
    },
    { headers: CORS }
  )
}

export async function GET(req: NextRequest) {
  try {
    sweepIfNeeded()
    const rl = rateLimit(`verify:${clientIp(req)}`, 120, 60000)
    if (!rl.ok) return limited(rl.retryAfterSec)
    const sp = req.nextUrl.searchParams
    if (sp.get('test') === '1') {
      if (!(await isLmAuthed())) return NextResponse.json({ error: 'غير مصرح' }, { status: 401, headers: CORS })
      return await adminTest(sp.get('key') ?? '')
    }
    return await handleVerify(
      sp.get('key') ?? '',
      sp.get('fp') ?? '',
      sp.get('nonce') ?? '',
      { screen: sp.get('screen'), tz: sp.get('tz'), lang: sp.get('lang'), ua: sp.get('ua'), ip: sp.get('ip') },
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
    if (!rl.ok) return limited(rl.retryAfterSec)
    const body = await req.json().catch(() => ({}))

    // توافق مع البرامج القديمة: فحص كلمة مرور الطوارئ — 5 محاولات/10 دقائق لكل IP
    if (body && String(body.action ?? '') === 'verifyAdmin') {
      const rlAdmin = rateLimit(`verify-admin:${ip}`, 5, 10 * 60000)
      if (!rlAdmin.ok) {
        return NextResponse.json(
          { valid: false },
          { status: 429, headers: { ...CORS, 'Retry-After': String(rlAdmin.retryAfterSec) } }
        )
      }
      try {
        await dbReady()
        const check = await checkAdminPassword(String(body.password ?? ''))
        return NextResponse.json({ valid: check.ok }, { headers: CORS })
      } catch (e) {
        console.error('[verify] verifyAdmin failed:', e)
        return NextResponse.json({ valid: false }, { headers: CORS })
      }
    }

    return await handleVerify(
      String(body?.key ?? ''),
      String(body?.fp ?? ''),
      String(body?.nonce ?? ''),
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
