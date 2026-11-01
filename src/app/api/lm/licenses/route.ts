import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { isLmAuthed } from '@/lib/lm-session'
import {
  getLmSetting,
  runMaintenance,
  generateLicenseKey,
  normalizeKey,
  computeEndDate,
  durationLabel,
  timeLeftParts,
  LM_UNITS,
  buildCustomerMessage,
  addLog,
} from '@/lib/lm'
import { sendLicenseEmail, type EmailSendResult } from '@/lib/lm-email'
import type { Prisma } from '@prisma/client'

// ============================================================
// /api/lm/licenses
// GET  قائمة التراخيص (بحث + فلاتر + ترقيم صفحات)
// POST إنشاء ترخيص جديد بمفتاح AX- موحّد
// ============================================================

function serialize(l: {
  id: string
  key: string
  clientName: string
  clientEmail: string | null
  startDate: Date
  durationUnit: string
  durationValue: number
  endDate: Date | null
  status: string
  notes: string | null
  deviceFp: string | null
  deviceBoundAt: Date | null
  lastDevice: string | null
  lastVerifyAt: Date | null
  activations: number
  deviceIp: string | null
  deviceCountry: string | null
  deviceCity: string | null
  deviceOs: string | null
  deviceBrowser: string | null
  deviceType: string | null
  deviceScreen: string | null
  deviceTz: string | null
  deviceLang: string | null
  alertSentAt: Date | null
  createdAt: Date
  project: { id: string; name: string }
}) {
  const left = timeLeftParts(l.endDate)
  const now = new Date()
  // نافذة التنبيه: المتبقي <= نسبة التنبيه من إجمالي المدة
  let alertDue = false
  if (l.status === 'Active' && l.durationUnit !== 'lifetime' && l.endDate) {
    const span = Math.abs(l.endDate.getTime() - l.startDate.getTime())
    const remain = l.endDate.getTime() - now.getTime()
    alertDue = remain > 0 && remain <= (span * 20) / 100
  }
  return {
    id: l.id,
    key: l.key,
    clientName: l.clientName,
    clientEmail: l.clientEmail,
    projectId: l.project.id,
    projectName: l.project.name,
    durationUnit: l.durationUnit,
    durationValue: l.durationValue,
    durationText: durationLabel(l.durationUnit, l.durationValue),
    startDate: l.startDate.toISOString(),
    endDate: l.endDate?.toISOString() ?? null,
    status: l.status,
    notes: l.notes,
    hasDevice: !!l.deviceFp,
    deviceBoundAt: l.deviceBoundAt?.toISOString() ?? null,
    lastDevice: l.lastDevice,
    lastVerifyAt: l.lastVerifyAt?.toISOString() ?? null,
    activations: l.activations,
    deviceIp: l.deviceIp,
    deviceCountry: l.deviceCountry,
    deviceCity: l.deviceCity,
    deviceOs: l.deviceOs,
    deviceBrowser: l.deviceBrowser,
    deviceType: l.deviceType,
    deviceScreen: l.deviceScreen,
    deviceTz: l.deviceTz,
    deviceLang: l.deviceLang,
    alertSentAt: l.alertSentAt?.toISOString() ?? null,
    daysLeft: l.endDate ? left.days : null,
    hoursLeft: l.endDate ? left.hours : null,
    minutesLeft: l.endDate ? left.minutes : null,
    alertDue,
  }
}

export async function GET(req: NextRequest) {
  if (!(await isLmAuthed())) {
    return NextResponse.json({ error: 'غير مصرح' }, { status: 401 })
  }
  try {
    await runMaintenance()
    const sp = req.nextUrl.searchParams
    const q = sp.get('q')?.trim() ?? ''
    const status = sp.get('status') ?? ''
    const projectId = sp.get('projectId') ?? ''
    const page = Math.max(1, Number(sp.get('page')) || 1)
    const pageSize = Math.min(100, Math.max(5, Number(sp.get('pageSize')) || 20))

    const where: Prisma.LicenseWhereInput = {}
    if (q) {
      where.OR = [
        { key: { contains: q } },
        { clientName: { contains: q } },
        { clientEmail: { contains: q } },
      ]
    }
    if (['Active', 'Suspended', 'Expired'].includes(status)) where.status = status
    if (projectId) where.projectId = projectId

    const [rows, total, setting] = await Promise.all([
      db.license.findMany({
        where,
        include: { project: { select: { id: true, name: true } } },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      db.license.count({ where }),
      getLmSetting(),
    ])

    const items = rows.map((l) => {
      const s = serialize(l)
      // إعادة حساب alertDue بالنسبة الفعلية من الإعدادات
      if (l.status === 'Active' && l.durationUnit !== 'lifetime' && l.endDate) {
        const span = Math.abs(l.endDate.getTime() - l.startDate.getTime())
        const remain = l.endDate.getTime() - Date.now()
        s.alertDue = remain > 0 && remain <= (span * setting.alertPercent) / 100
      }
      return s
    })

    return NextResponse.json({ items, total, page, pageSize })
  } catch (e) {
    console.error('[lm/licenses] list failed:', e)
    return NextResponse.json({ error: 'حدث خطأ غير متوقع' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  if (!(await isLmAuthed())) {
    return NextResponse.json({ error: 'غير مصرح' }, { status: 401 })
  }
  try {
    const body = await req.json().catch(() => ({}))
    const projectId = String(body?.projectId ?? '')
    // مشروع جديد بالاسم اليدوي — بيتسجّل تلقائيًا في قايمة المشاريع
    const newProjectName = String(body?.newProjectName ?? '').trim().slice(0, 80)
    const clientName = String(body?.clientName ?? '').trim()
    const clientEmail = body?.clientEmail ? String(body.clientEmail).trim() : null
    const unit = String(body?.unit ?? 'day')
    const value = unit === 'lifetime' ? 1 : Math.max(1, Math.floor(Number(body?.value) || 0))
    const notes = body?.notes ? String(body.notes).slice(0, 300) : null

    if (!projectId && !newProjectName)
      return NextResponse.json({ error: 'اختر مشروعًا قائمًا أو اكتب اسم مشروع جديد' }, { status: 400 })
    if (!clientName) return NextResponse.json({ error: 'اكتب اسم العميل' }, { status: 400 })
    if (!LM_UNITS.includes(unit as (typeof LM_UNITS)[number]))
      return NextResponse.json({ error: 'مدة غير معروفة' }, { status: 400 })
    if (unit !== 'lifetime' && value < 1)
      return NextResponse.json({ error: 'اكتب عدد صحيح للمدة' }, { status: 400 })

    // المشروع: قائم من القايمة أو جديد بالاسم اليدوي (إنشاء تلقائي لو مش موجود)
    let project: { id: string; name: string } | null = null
    if (projectId) {
      const found = await db.project.findUnique({
        where: { id: projectId },
        select: { id: true, name: true },
      })
      if (!found) return NextResponse.json({ error: 'المشروع غير موجود' }, { status: 404 })
      project = found
    } else {
      project = await db.project.findUnique({ where: { name: newProjectName }, select: { id: true, name: true } })
      if (!project) {
        project = await db.project.create({ data: { name: newProjectName }, select: { id: true, name: true } })
      }
    }
    if (!project) return NextResponse.json({ error: 'تعذر تحديد المشروع' }, { status: 400 })

    // توليد مفتاح فريد
    let key = generateLicenseKey()
    for (let i = 0; i < 5; i++) {
      const exists = await db.license.findUnique({ where: { key: normalizeKey(key) } })
      if (!exists) break
      key = generateLicenseKey()
    }
    key = normalizeKey(key)

    const startDate = new Date()
    const endDate = computeEndDate(unit, value, startDate)

    const created = await db.license.create({
      data: {
        key,
        projectId: project.id,
        clientName,
        clientEmail,
        startDate,
        durationUnit: unit,
        durationValue: value,
        endDate,
        status: 'Active',
        notes,
      },
      include: { project: { select: { id: true, name: true } } },
    })

    await addLog(created.id, 'created', `ترخيص جديد لـ ${clientName} — ${durationLabel(unit, value)}`)

    const customerMessage = buildCustomerMessage({
      kind: unit === 'lifetime' ? 'lifetime' : 'welcome',
      project: project.name,
      clientName,
      key,
      unit,
      value,
      start: startDate,
      end: endDate,
    })

    // ---------- إيميل التفعيل (نفس sendNewLicenseEmail / sendLifetimeEmail القديم) ----------
    // يُرسل للمدير + بريد العميل — وبغير توثيق يُسجّل في سجل الإيميلات (وضع المحاكاة)
    let email: EmailSendResult = { status: 'simulated' }
    try {
      email = await sendLicenseEmail(
        unit === 'lifetime' ? 'lifetime' : 'new',
        {
          id: created.id,
          key,
          clientName,
          clientEmail,
          startDate,
          endDate,
          durationUnit: unit,
          durationValue: value,
          project: { name: project.name },
        },
        {},
        req.nextUrl.origin
      )
    } catch (e) {
      console.error('[lm/licenses] license email failed:', e)
      email = { status: 'failed', error: e instanceof Error ? e.message : 'خطأ غير معروف' }
    }

    return NextResponse.json({ license: serialize(created), customerMessage, email }, { status: 201 })
  } catch (e) {
    console.error('[lm/licenses] create failed:', e)
    return NextResponse.json({ error: 'حدث خطأ غير متوقع' }, { status: 500 })
  }
}
