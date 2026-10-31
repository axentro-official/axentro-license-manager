import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { ApiError, handleApiError } from '@/lib/api-utils'
import { buildQueueSnapshot, publishQueueUpdate, toTicketView, withLock } from '@/lib/queue-engine'
import { emitTo } from '@/lib/socket-emit'
import { SocketEvents } from '@/lib/queue-types'

// ============================================================
// POST /api/tickets/[id]/action
// إجراءات التذكرة: start | finish | noshow | cancel
// ============================================================
export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await ctx.params
    const body = await req.json().catch(() => ({}))
    const action = String(body?.action ?? '')

    const ticket = await db.ticket.findUnique({ where: { id }, include: { service: true, counter: true } })
    if (!ticket) throw new ApiError(404, 'التذكرة غير موجودة')

    const updated = await withLock(`tenant:${ticket.tenantId}`, async () => {
      const now = new Date()
      switch (action) {
        case 'start': {
          if (ticket.status !== 'called') {
            throw new ApiError(409, 'لا يمكن بدء الخدمة إلا بعد استدعاء التذكرة')
          }
          return db.ticket.update({
            where: { id },
            data: { status: 'serving', startedAt: now },
            include: { service: true, counter: true },
          })
        }
        case 'finish': {
          if (ticket.status !== 'serving' && ticket.status !== 'called') {
            throw new ApiError(409, 'لا يمكن إنهاء تذكرة ليست قيد الخدمة')
          }
          // تفريغ النافذة الذرية
          await db.counter.updateMany({
            where: { currentTicketId: id },
            data: { currentTicketId: null },
          })
          return db.ticket.update({
            where: { id },
            data: { status: 'done', finishedAt: now },
            include: { service: true, counter: true },
          })
        }
        case 'noshow': {
          if (ticket.status !== 'called') {
            throw new ApiError(409, 'لا يمكن وضع علامة "لم يحضر" إلا لتذكرة مستدعاة')
          }
          await db.counter.updateMany({
            where: { currentTicketId: id },
            data: { currentTicketId: null },
          })
          return db.ticket.update({
            where: { id },
            data: { status: 'noshow', finishedAt: now },
            include: { service: true, counter: true },
          })
        }
        case 'cancel': {
          if (!['waiting', 'called'].includes(ticket.status)) {
            throw new ApiError(409, 'لا يمكن إلغاء هذه التذكرة في حالتها الحالية')
          }
          await db.counter.updateMany({
            where: { currentTicketId: id },
            data: { currentTicketId: null },
          })
          return db.ticket.update({
            where: { id },
            data: { status: 'cancelled', finishedAt: now },
            include: { service: true, counter: true },
          })
        }
        default:
          throw new ApiError(400, 'إجراء غير معروف')
      }
    })

    // بث حدث خاص للعميل (يُظهر شاشة "دورك الآن" أو نهاية الخدمة)
    if (action === 'start') {
      await emitTo(`ticket:${id}`, SocketEvents.TICKET_CALLED, {
        ...toTicketView(updated),
        phase: 'serving',
      })
    } else if (action === 'finish' || action === 'noshow' || action === 'cancel') {
      await emitTo(`ticket:${id}`, SocketEvents.TICKET_UPDATE, toTicketView(updated))
    }

    await publishQueueUpdate(ticket.tenantId)

    const snap = await buildQueueSnapshot(ticket.tenantId)
    const view =
      snap
        ? [...snap.waiting, ...snap.called, ...snap.serving, ...snap.recentDone].find(
            (t) => t.id === id
          ) ?? toTicketView(updated)
        : toTicketView(updated)

    return NextResponse.json({ ticket: view })
  } catch (e) {
    return handleApiError(e)
  }
}
