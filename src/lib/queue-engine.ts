import { db } from '@/lib/db'
import { emitMany, emitTo } from '@/lib/socket-emit'
import {
  CounterView,
  QueueSnapshot,
  QueueTicketView,
  ServiceView,
  SocketEvents,
  TicketStatus,
} from '@/lib/queue-types'

// ============================================================
// القفل الذكي (Smart Lock) - يمنع تضارب الحجوزات في نفس اللحظة
// خريطة أقفال غير متزامنة: أي عمليات حساسة لنفس المنشأة تُنفَّذ تسلسليًا
// ============================================================
const locks = new Map<string, Promise<unknown>>()

export function withLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const prev = locks.get(key) ?? Promise.resolve()
  const next = prev.then(fn, fn)
  locks.set(
    key,
    next.catch(() => undefined)
  )
  return next
}

// ============================================================
// أدوات مساعدة
// ============================================================
export function startOfDay(d = new Date()): Date {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  return x
}

export function padCode(n: number): string {
  return String(n).padStart(3, '0')
}

export function generateLicenseCode(): string {
  const rand = () =>
    Math.random().toString(36).slice(2, 6).toUpperCase().padEnd(4, 'X')
  return `AXQ-${rand()}-${rand()}`
}

/**
 * هل الاشتراك ساري؟
 */
export function isSubscriptionActive(tenant: {
  status: string
  planExpiresAt: Date | null
}): boolean {
  if (tenant.status !== 'active') return false
  if (!tenant.planExpiresAt) return false
  return tenant.planExpiresAt.getTime() > Date.now()
}

// ============================================================
// حساب متوسط وقت الخدمة الفعلي
// النظام يتعلم من الحركة الحقيقية: 70% متوسط فعلي (آخر 20 تذكرة مكتملة)
// + 30% المتوسط المُدخل إداريًا
// ============================================================
export async function getEffectiveAvgMinutes(
  serviceId: string,
  configured: number
): Promise<number> {
  try {
    const done = await db.ticket.findMany({
      where: {
        serviceId,
        status: 'done',
        finishedAt: { not: null },
      },
      orderBy: { finishedAt: 'desc' },
      take: 20,
      select: { startedAt: true, calledAt: true, createdAt: true, finishedAt: true },
    })
    if (done.length < 3) return configured
    const durations = done
      .map(
        (t) =>
          (t.finishedAt!.getTime() -
            (t.startedAt ?? t.calledAt ?? t.createdAt).getTime()) /
          60000
      )
      .filter((d) => d > 0.2 && d < 240)
    if (durations.length < 3) return configured
    const actual = durations.reduce((a, b) => a + b, 0) / durations.length
    return Math.max(1, Math.round(actual * 0.7 + configured * 0.3))
  } catch {
    return configured
  }
}

// ============================================================
// تحويل تذكرة قاعدة البيانات إلى العرض الموحد
// ============================================================
type TicketWithRelations = {
  id: string
  code: string
  number: number
  customerName: string
  customerPhone: string
  status: string
  source: string
  counterId: string | null
  createdAt: Date
  calledAt: Date | null
  startedAt: Date | null
  finishedAt: Date | null
  estimatedAt: Date | null
  service: { id: string; name: string; prefix: string }
  counter?: { id: string; name: string } | null
}

export function toTicketView(
  t: TicketWithRelations,
  extra: Partial<QueueTicketView> = {}
): QueueTicketView {
  return {
    id: t.id,
    code: t.code,
    number: t.number,
    customerName: t.customerName,
    customerPhone: t.customerPhone,
    status: t.status as TicketStatus,
    source: t.source,
    serviceId: t.service.id,
    serviceName: t.service.name,
    servicePrefix: t.service.prefix,
    counterId: t.counterId,
    counterName: t.counter?.name ?? null,
    createdAt: t.createdAt.toISOString(),
    calledAt: t.calledAt?.toISOString() ?? null,
    startedAt: t.startedAt?.toISOString() ?? null,
    finishedAt: t.finishedAt?.toISOString() ?? null,
    estimatedAt: t.estimatedAt?.toISOString() ?? null,
    peopleAhead: 0,
    ...extra,
  }
}

// ============================================================
// بناء لقطة الطابور الكاملة (Snapshot) - تُرسل للحضور والشاشات
// وتُستخدم لحساب الوقت الفعلي المتوقع لكل عميل
// ============================================================
export async function buildQueueSnapshot(
  tenantId: string
): Promise<QueueSnapshot | null> {
  const tenant = await db.tenant.findUnique({
    where: { id: tenantId },
    include: {
      services: { orderBy: { createdAt: 'asc' } },
      counters: { include: { service: true } },
    },
  })
  if (!tenant) return null

  const today = startOfDay()
  const ticketsToday = await db.ticket.findMany({
    where: { tenantId, createdAt: { gte: today } },
    orderBy: { createdAt: 'asc' },
    include: { service: true, counter: true },
  })

  const waiting = ticketsToday.filter((t) => t.status === 'waiting')
  const called = ticketsToday.filter((t) => t.status === 'called')
  const serving = ticketsToday.filter((t) => t.status === 'serving')
  const doneToday = ticketsToday.filter((t) => t.status === 'done')
  const recentDone = [...doneToday].reverse().slice(0, 10)

  // المتوسط الفعلي لكل خدمة
  const avgMap = new Map<string, number>()
  await Promise.all(
    tenant.services.map(async (s) => {
      avgMap.set(s.id, await getEffectiveAvgMinutes(s.id, s.avgMinutes))
    })
  )

  // عدد العملاء في الخدمة حاليًا (محتلين الطابور الفعلي)
  const activeCount = new Map<string, number>()
  for (const t of [...called, ...serving]) {
    activeCount.set(t.serviceId, (activeCount.get(t.serviceId) ?? 0) + 1)
  }

  // حساب الترتيب والوقت المتوقع لكل منتظر
  const idx = new Map<string, number>()
  const nowMs = Date.now()
  const waitingViews: QueueTicketView[] = waiting.map((t) => {
    const i = idx.get(t.serviceId) ?? 0
    idx.set(t.serviceId, i + 1)
    const ahead = (activeCount.get(t.serviceId) ?? 0) + i
    const avg = avgMap.get(t.serviceId) ?? 10
    return toTicketView(t, {
      peopleAhead: ahead,
      estimatedAt: new Date(nowMs + ahead * avg * 60000).toISOString(),
      estMinutes: ahead * avg,
    })
  })

  const counterViews: CounterView[] = tenant.counters.map((c) => {
    const cur =
      called.find((t) => t.counterId === c.id) ??
      serving.find((t) => t.counterId === c.id) ??
      ticketsToday.find((t) => t.id === c.currentTicketId)
    return {
      id: c.id,
      name: c.name,
      serviceId: c.serviceId,
      serviceName: c.service?.name ?? null,
      currentTicket: cur
        ? toTicketView(cur, {
            peopleAhead: 0,
            estimatedAt: new Date(nowMs).toISOString(),
            estMinutes: 0,
          })
        : null,
    }
  })

  const serviceViews: ServiceView[] = tenant.services.map((s) => ({
    id: s.id,
    name: s.name,
    prefix: s.prefix,
    avgMinutes: s.avgMinutes,
    effectiveAvgMinutes: avgMap.get(s.id) ?? s.avgMinutes,
    active: s.active,
  }))

  // إحصائيات اليوم الفعلية
  const waitDurations = ticketsToday
    .filter((t) => t.calledAt)
    .map((t) => (t.calledAt!.getTime() - t.createdAt.getTime()) / 60000)
  const serviceDurations = doneToday
    .filter((t) => t.finishedAt)
    .map(
      (t) =>
        (t.finishedAt!.getTime() - (t.startedAt ?? t.calledAt ?? t.createdAt).getTime()) /
        60000
    )
  const mean = (arr: number[]) =>
    arr.length ? Math.round((arr.reduce((a, b) => a + b, 0) / arr.length) * 10) / 10 : null

  return {
    tenant: {
      id: tenant.id,
      name: tenant.name,
      code: tenant.code,
      category: tenant.category,
      status: tenant.status,
      plan: tenant.plan,
      planExpiresAt: tenant.planExpiresAt?.toISOString() ?? null,
      alertMinutes: tenant.alertMinutes,
    },
    services: serviceViews,
    counters: counterViews,
    waiting: waitingViews,
    called: called.map((t) => toTicketView(t, { peopleAhead: 0, estMinutes: 0 })),
    serving: serving.map((t) => toTicketView(t, { peopleAhead: 0, estMinutes: 0 })),
    recentDone: recentDone.map((t) => toTicketView(t, { peopleAhead: 0, estMinutes: 0 })),
    stats: {
      waitingCount: waiting.length,
      servedToday: doneToday.length,
      totalToday: ticketsToday.length,
      avgWaitMinutes: mean(waitDurations),
      avgServiceMinutes: mean(serviceDurations),
    },
    version: Date.now(),
  }
}

// ============================================================
// نشر التحديث اللحظي:
// 1) لقطة كاملة لغرفة المنشأة (لوحة التحكم + شاشة الانتظار)
// 2) تحديث فردي لكل تذكرة حية في غرفتها الخاصة (موبايل العميل)
// 3) التنبيه الذكي: إذا اقترب دور العميل (حسب alertMinutes)
// ============================================================
export async function publishQueueUpdate(tenantId: string): Promise<void> {
  try {
    const snap = await buildQueueSnapshot(tenantId)
    if (!snap) return

    const live = [...snap.waiting, ...snap.called, ...snap.serving]

    await emitMany([
      { room: `tenant:${tenantId}`, event: SocketEvents.SNAPSHOT, data: snap },
      ...live.map((t) => ({
        room: `ticket:${t.id}`,
        event: SocketEvents.TICKET_UPDATE,
        data: t,
      })),
    ])

    // ---- التنبيه الذكي ----
    // إذا كان الوقت المتوقع للدور <= alertMinutes → أرسل تنبيهًا واحدًا فقط
    for (const t of snap.waiting) {
      if (!t.estimatedAt) continue
      const minsLeft = (new Date(t.estimatedAt).getTime() - Date.now()) / 60000
      if (minsLeft <= snap.tenant.alertMinutes && minsLeft > -0.5) {
        // تحديث ذري: نفّذ التنبيه مرة واحدة فقط حتى لو تزامنت عدة طلبات
        const updated = await db.ticket.updateMany({
          where: { id: t.id, notified: false },
          data: { notified: true },
        })
        if (updated.count > 0) {
          await emitTo(`ticket:${t.id}`, SocketEvents.TICKET_ALERT, {
            ticketId: t.id,
            code: t.code,
            customerName: t.customerName,
            minutesLeft: Math.max(1, Math.round(minsLeft)),
            type: 'approaching',
          })
        }
      }
    }
  } catch (err) {
    console.error('[publishQueueUpdate] failed:', err)
  }
}
