import { NextRequest, NextResponse } from 'next/server'
import { db, dbReady } from '@/lib/db'
import { isLmAuthed } from '@/lib/lm-session'
import {
  computeEndDate,
  durationLabel,
  unitToMs,
  buildCustomerMessage,
  addLog,
  logActionLabel,
  LM_UNITS,
} from '@/lib/lm'
import { sendLicenseEmail, type EmailSendResult } from '@/lib/lm-email'

// ============================================================
// /api/lm/licenses/[id]
// GET    تفاصيل + سجل النشاط
// PATCH  تجديد / إيقاف / تفعيل / إعادة تعيين الجهاز / تعديل / تسجيل تنبيه
// DELETE حذف الترخيص
// ============================================================

type Ctx = { params: Promise<{ id: string }> }

async function loadLicense(id: string) {
  return db.license.findUnique({
    where: { id },
    include: { project: { select: { id: true, name: true } } },
  })
}

export async function GET(_req: NextRequest, ctx: Ctx) {
  await dbReady()
  if (!(await isLmAuthed())) return NextResponse.json({ error: 'غير مصرح' }, { status: 401 })
  try {
    const { id } = await ctx.params
    const license = await loadLicense(id)
    if (!license) return NextResponse.json({ error: 'الترخيص غير موجود' }, { status: 404 })
    const [logs, events] = await Promise.all([
      db.licenseLog.findMany({
        where: { licenseId: id },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      // سجل التحققات: كل محاولة بالـ IP والموقع ونوع الجهاز حرفيًا
      db.verifyEvent.findMany({
        where: { licenseId: id },
        orderBy: { createdAt: 'desc' },
        take: 60,
      }),
    ])
    return NextResponse.json({
      license: {
        ...license,
        startDate: license.startDate.toISOString(),
        endDate: license.endDate?.toISOString() ?? null,
        deviceBoundAt: license.deviceBoundAt?.toISOString() ?? null,
        lastVerifyAt: license.lastVerifyAt?.toISOString() ?? null,
        createdAt: license.createdAt.toISOString(),
        updatedAt: license.updatedAt.toISOString(),
        durationText: durationLabel(license.durationUnit, license.durationValue),
      },
      logs: logs.map((l) => ({
        id: l.id,
        action: l.action,
        actionLabel: logActionLabel(l.action),
        detail: l.detail,
        createdAt: l.createdAt.toISOString(),
      })),
      events: events.map((e) => ({
        id: e.id,
        result: e.result,
        ip: e.ip,
        country: e.country,
        city: e.city,
        os: e.os,
        browser: e.browser,
        deviceType: e.deviceType,
        screen: e.screen,
        tz: e.tz,
        lang: e.lang,
        createdAt: e.createdAt.toISOString(),
      })),
    })
  } catch (e) {
    console.error('[lm/licenses/id] get failed:', e)
    return NextResponse.json({ error: 'حدث خطأ غير متوقع' }, { status: 500 })
  }
}

export async function PATCH(req: NextRequest, ctx: Ctx) {
  await dbReady()
  if (!(await isLmAuthed())) return NextResponse.json({ error: 'غير مصرح' }, { status: 401 })
  try {
    const { id } = await ctx.params
    const body = await req.json().catch(() => ({}))
    const action = String(body?.action ?? '')
    const license = await loadLicense(id)
    if (!license) return NextResponse.json({ error: 'الترخيص غير موجود' }, { status: 404 })
    const now = new Date()

    // ---------- تجديد ----------
    if (action === 'renew') {
      if (license.durationUnit === 'lifetime')
        return NextResponse.json({ error: 'الترخيص مدى الحياة أصلاً' }, { status: 400 })
      const unit = String(body?.unit ?? license.durationUnit)
      const value = Math.max(1, Math.floor(Number(body?.value) || 0))
      if (!LM_UNITS.includes(unit as (typeof LM_UNITS)[number]) || unit === 'lifetime')
        return NextResponse.json({ error: 'اختر مدة صحيحة' }, { status: 400 })
      if (value < 1) return NextResponse.json({ error: 'اكتب عدد صحيح' }, { status: 400 })

      const currentEnd = license.endDate ?? now
      const base = currentEnd > now ? currentEnd : now
      const newEnd = computeEndDate(unit, value, base)
      if (!newEnd) return NextResponse.json({ error: 'تعذر حساب التاريخ' }, { status: 400 })

      // إعادة حساب إجمالي المدة من تاريخ البدء (نفس منطق النظام القديم)
      const unitMs = unitToMs(unit)
      const newValue = Math.max(1, Math.ceil((newEnd.getTime() - license.startDate.getTime()) / unitMs))

      const updated = await db.license.update({
        where: { id },
        // تصفير التنبيه زي الشيت القديم (alert_sent = No) — عشان ينبّه تاني قرب الانتهاء الجديد
        data: { endDate: newEnd, durationUnit: unit, durationValue: newValue, status: 'Active', alertSentAt: null },
        include: { project: { select: { id: true, name: true } } },
      })
      await addLog(id, 'renewed', `+${value} ${durationLabel(unit, 1)} — الانتهاء الجديد ${newEnd.toISOString()}`)
      const customerMessage = buildCustomerMessage({
        kind: 'renewed',
        project: license.project.name,
        clientName: license.clientName,
        key: license.key,
        unit,
        value,
        end: newEnd,
      })

      // ---------- إيميل التجديد (نفس sendRenewalEmail القديم) ----------
      let email: EmailSendResult = { status: 'simulated' }
      try {
        email = await sendLicenseEmail(
          'renewed',
          {
            id,
            key: license.key,
            clientName: license.clientName,
            clientEmail: license.clientEmail,
            startDate: license.startDate,
            endDate: newEnd,
            durationUnit: unit,
            durationValue: newValue,
            project: { name: license.project.name },
          },
          { addedValue: value, addedUnit: unit, newEnd },
          req.nextUrl.origin
        )
      } catch (e) {
        console.error('[lm/licenses/id] renewal email failed:', e)
        email = { status: 'failed', error: e instanceof Error ? e.message : 'خطأ غير معروف' }
      }

      return NextResponse.json({ ok: true, endDate: newEnd.toISOString(), customerMessage, email })
    }

    // ---------- إيقاف ----------
    if (action === 'suspend') {
      await db.license.update({ where: { id }, data: { status: 'Suspended' } })
      await addLog(id, 'suspended', `تم إيقاف ترخيص ${license.clientName}`)
      return NextResponse.json({ ok: true })
    }

    // ---------- تفعيل ----------
    if (action === 'activate') {
      if (license.endDate && license.endDate < now && license.durationUnit !== 'lifetime') {
        return NextResponse.json(
          { error: 'الترخيص منتهي المدة — استخدم التجديد لتمديده ثم يتفعل تلقائيًا' },
          { status: 400 }
        )
      }
      await db.license.update({ where: { id }, data: { status: 'Active' } })
      await addLog(id, 'activated', `تم تفعيل ترخيص ${license.clientName}`)
      return NextResponse.json({ ok: true })
    }

    // ---------- إعادة تعيين قفل الجهاز ----------
    if (action === 'resetDevice') {
      if (!license.deviceFp)
        return NextResponse.json({ error: 'الترخيص غير مقفول على جهاز' }, { status: 400 })
      await db.license.update({
        where: { id },
        data: {
          deviceFp: null,
          deviceBoundAt: null,
          activations: 0,
          // مسح لقطة بيانات الجهاز كذلك
          deviceIp: null,
          deviceCountry: null,
          deviceCity: null,
          deviceOs: null,
          deviceBrowser: null,
          deviceType: null,
          deviceScreen: null,
          deviceTz: null,
          deviceLang: null,
        },
      })
      await addLog(id, 'device_reset', 'فُكّ قفل الجهاز — سيُقفل على أول جهاز يفعّله مجددًا')
      return NextResponse.json({ ok: true })
    }

    // ---------- تسجيل إرسال تنبيه للعميل ----------
    if (action === 'markAlerted') {
      await addLog(id, 'alerted', 'تم إرسال/نسخ رسالة التنبيه للعميل')
      return NextResponse.json({ ok: true })
    }

    // ---------- تعديل بيانات ----------
    if (action === 'update') {
      const clientName = body?.clientName !== undefined ? String(body.clientName).trim() : license.clientName
      const clientEmail =
        body?.clientEmail !== undefined ? String(body.clientEmail).trim() || null : license.clientEmail
      const notes = body?.notes !== undefined ? String(body.notes).slice(0, 300) || null : license.notes
      if (!clientName) return NextResponse.json({ error: 'اسم العميل مطلوب' }, { status: 400 })
      await db.license.update({ where: { id }, data: { clientName, clientEmail, notes } })
      await addLog(id, 'edited', 'تعديل بيانات العميل')
      return NextResponse.json({ ok: true })
    }

    return NextResponse.json({ error: 'إجراء غير معروف' }, { status: 400 })
  } catch (e) {
    console.error('[lm/licenses/id] patch failed:', e)
    return NextResponse.json({ error: 'حدث خطأ غير متوقع' }, { status: 500 })
  }
}

export async function DELETE(_req: NextRequest, ctx: Ctx) {
  await dbReady()
  if (!(await isLmAuthed())) return NextResponse.json({ error: 'غير مصرح' }, { status: 401 })
  try {
    const { id } = await ctx.params
    const license = await loadLicense(id)
    if (!license) return NextResponse.json({ error: 'الترخيص غير موجود' }, { status: 404 })
    await db.license.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error('[lm/licenses/id] delete failed:', e)
    return NextResponse.json({ error: 'حدث خطأ غير متوقع' }, { status: 500 })
  }
}
