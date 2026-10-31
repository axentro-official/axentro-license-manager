import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { ApiError, handleApiError } from '@/lib/api-utils'
import { buildQueueSnapshot, publishQueueUpdate, withLock } from '@/lib/queue-engine'
import { emitTo } from '@/lib/socket-emit'
import { SocketEvents } from '@/lib/queue-types'

// ============================================================
// POST /api/queue/call-next - استدعاء التذكرة التالية لنافذة
// محمي بقفل ذكي: لا يمكن لنافذتين سحب نفس التذكرة إطلاقًا
// ============================================================
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    const tenantId = String(body?.tenantId ?? '')
    const counterId = String(body?.counterId ?? '')
    const specificTicketId = body?.ticketId ? String(body.ticketId) : null
    if (!tenantId || !counterId) {
      return NextResponse.json({ error: 'tenantId و counterId مطلوبان' }, { status: 400 })
    }

    const result = await withLock(`tenant:${tenantId}`, async () => {
      const counter = await db.counter.findFirst({ where: { id: counterId, tenantId } })
      if (!counter) throw new ApiError(404, 'النافذة غير موجودة')

      const now = new Date()

      // إغلاق التذكرة الحالية للنافذة إن كانت مفتوحة
      if (counter.currentTicketId) {
        const current = await db.ticket.findUnique({
          where: { id: counter.currentTicketId },
        })
        if (current && ['called', 'serving'].includes(current.status)) {
          await db.ticket.update({
            where: { id: current.id },
            data: {
              status: current.status === 'serving' ? 'done' : 'noshow',
              finishedAt: now,
            },
          })
        }
      }

      // اختيار التالي: تذكرة محددة إن طُلبت، وإلا FIFO (مع تخصيص النافذة لخدمة محددة إن وُجد)
      const next = specificTicketId
        ? await db.ticket.findFirst({
            where: { id: specificTicketId, tenantId, status: 'waiting' },
            include: { service: true },
          })
        : await db.ticket.findFirst({
            where: {
              tenantId,
              status: 'waiting',
              ...(counter.serviceId ? { serviceId: counter.serviceId } : {}),
            },
            orderBy: { createdAt: 'asc' },
            include: { service: true },
          })

      if (!next) {
        // لا يوجد منتظر - فقط أغلق الحالي
        await db.counter.update({ where: { id: counter.id }, data: { currentTicketId: null } })
        return { called: null }
      }

      // ---- قفل تفاؤلي: التحديث ينجح مرة واحدة فقط حتى مع طلبات متزامنة ----
      const claim = await db.ticket.updateMany({
        where: { id: next.id, status: 'waiting' },
        data: { status: 'called', calledAt: now, counterId: counter.id },
      })
      if (claim.count === 0) {
        throw new ApiError(409, 'تم استدعاء التذكرة من نافذة أخرى لحظياً - حاول مجددًا')
      }

      await db.counter.update({
        where: { id: counter.id },
        data: { currentTicketId: next.id },
      })

      const fresh = await db.ticket.findUnique({
        where: { id: next.id },
        include: { service: true, counter: true },
      })
      return { called: fresh }
    })

    if (result.called) {
      // حدث "دورك الآن!" لموبايل العميل فورًا (جزء من الثانية)
      await emitTo(`ticket:${result.called.id}`, SocketEvents.TICKET_CALLED, {
        ticketId: result.called.id,
        code: result.called.code,
        counterName: result.called.counter?.name ?? null,
        serviceName: result.called.service.name,
        phase: 'called',
      })
      // حدث لغرفة المنشأة (شاشة الانتظار تعزف الجرس وتُحدث العرض)
      await emitTo(`tenant:${tenantId}`, SocketEvents.TICKET_CALLED, {
        ticketId: result.called.id,
        code: result.called.code,
        counterName: result.called.counter?.name ?? null,
        serviceName: result.called.service.name,
        phase: 'called',
      })
    }

    await publishQueueUpdate(tenantId)

    const snap = await buildQueueSnapshot(tenantId)
    return NextResponse.json({
      called: snap?.called.find((t) => t.id === result.called?.id) ?? null,
      snapshot: snap,
    })
  } catch (e) {
    return handleApiError(e)
  }
}
