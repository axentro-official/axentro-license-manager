import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { ApiError, handleApiError } from '@/lib/api-utils'
import {
  buildQueueSnapshot,
  isSubscriptionActive,
  padCode,
  publishQueueUpdate,
  startOfDay,
  toTicketView,
  withLock,
} from '@/lib/queue-engine'
import { getPlan } from '@/lib/config'

// ============================================================
// POST /api/tickets - حجز فوري (حجز تذكرة ذكية)
// محمي بأقفال ذكية لمنع تضارب الحجوزات في نفس اللحظة
// ============================================================
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    const tenantId = String(body?.tenantId ?? '')
    const serviceId = String(body?.serviceId ?? '')
    const customerName = String(body?.customerName ?? '').trim().slice(0, 60)
    const customerPhoneRaw = String(body?.customerPhone ?? '')
    const source = body?.source === 'reception' ? 'reception' : 'qr'

    if (!tenantId || !serviceId || !customerName) {
      return NextResponse.json(
        { error: 'الاسم ورقم الهاتف والخدمة كلها مطلوبة' },
        { status: 400 }
      )
    }
    const phone = customerPhoneRaw.replace(/[\s-]/g, '')
    if (!/^\+?\d{9,15}$/.test(phone)) {
      return NextResponse.json({ error: 'رقم الهاتف غير صحيح' }, { status: 400 })
    }

    const ticket = await withLock(`tenant:${tenantId}`, async () => {
      const tenant = await db.tenant.findUnique({ where: { id: tenantId } })
      if (!tenant) throw new ApiError(404, 'المنشأة غير موجودة')
      if (!isSubscriptionActive(tenant)) {
        throw new ApiError(403, 'انتهى اشتراك المنشأة - الحجز غير متاح حاليًا')
      }

      const service = await db.service.findFirst({
        where: { id: serviceId, tenantId, active: true },
      })
      if (!service) throw new ApiError(404, 'الخدمة غير متاحة حاليًا')

      // ---- منع تضارب/تكرار الحجز: نفس الهاتف لديه تذكرة نشطة ----
      const dup = await db.ticket.findFirst({
        where: {
          tenantId,
          customerPhone: phone,
          status: { in: ['waiting', 'called', 'serving'] },
        },
      })
      if (dup) {
        throw new ApiError(
          409,
          `لديك تذكرة نشطة بالفعل برقم ${dup.code} في هذه المنشأة`
        )
      }

      // ---- حد الباقة الشهري ----
      const plan = getPlan(tenant.plan)
      const monthStart = new Date()
      monthStart.setDate(1)
      monthStart.setHours(0, 0, 0, 0)
      const monthCount = await db.ticket.count({
        where: { tenantId, createdAt: { gte: monthStart } },
      })
      if (monthCount >= plan.maxTicketsPerMonth) {
        throw new ApiError(
          403,
          'تم الوصول للحد الأقصى للتذاكر الشهرية في باقة الاشتراك'
        )
      }

      // ---- معاملة ذرية لتوليد الرقم التسلسلي اليومي بدون تضارب ----
      return db.$transaction(async (tx) => {
        const today = startOfDay()
        const last = await tx.ticket.findFirst({
          where: { tenantId, createdAt: { gte: today } },
          orderBy: { number: 'desc' },
          select: { number: true },
        })
        const number = (last?.number ?? 0) + 1
        return tx.ticket.create({
          data: {
            tenantId,
            serviceId,
            number,
            code: `${service.prefix}-${padCode(number)}`,
            customerName,
            customerPhone: phone,
            source,
            status: 'waiting',
          },
          include: { service: true, counter: true },
        })
      })
    })

    // انشر اللقطة الجديدة + التنبيهات لحظيًا (يشمل حساب الوقت المتوقع)
    await publishQueueUpdate(tenantId)

    // أعد التذكرة بصيغة العرض الحية مع التقدير المحسوب
    const snap = await buildQueueSnapshot(tenantId)
    const view = snap
      ? [...snap.waiting, ...snap.called, ...snap.serving].find(
          (t) => t.id === ticket.id
        ) ?? toTicketView(ticket)
      : toTicketView(ticket)

    return NextResponse.json({ ticket: view }, { status: 201 })
  } catch (e) {
    return handleApiError(e)
  }
}

// ============================================================
// GET /api/tickets?code=A-012 - جلب تذكرة حية بالكود
// ============================================================
export async function GET(req: NextRequest) {
  try {
    const code = req.nextUrl.searchParams.get('code')?.trim().toUpperCase()
    if (!code) {
      return NextResponse.json({ error: 'كود التذكرة مطلوب' }, { status: 400 })
    }
    const ticket = await db.ticket.findUnique({
      where: { code },
      include: { service: true, tenant: true, counter: true },
    })
    if (!ticket) {
      return NextResponse.json({ error: 'لا توجد تذكرة بهذا الكود' }, { status: 404 })
    }

    const snap = await buildQueueSnapshot(ticket.tenantId)
    const all = snap
      ? [...snap.waiting, ...snap.called, ...snap.serving, ...snap.recentDone]
      : []
    const view = all.find((t) => t.id === ticket.id)
    if (view && snap) {
      return NextResponse.json({ ticket: view, tenant: snap.tenant })
    }

    return NextResponse.json({ ticket: toTicketView(ticket), tenant: null })
  } catch (e) {
    return handleApiError(e)
  }
}
