// ============================================================
// أنواع مشتركة بين الخادم والواجهة - نظام إدارة الطوابير الذكي
// ============================================================

export type TicketStatus =
  | 'waiting'
  | 'called'
  | 'serving'
  | 'done'
  | 'noshow'
  | 'cancelled'

export const STATUS_LABELS: Record<TicketStatus, string> = {
  waiting: 'في الانتظار',
  called: 'تم الاستدعاء',
  serving: 'جاري الخدمة',
  done: 'تمت الخدمة',
  noshow: 'لم يحضر',
  cancelled: 'ملغاة',
}

export interface ServiceView {
  id: string
  name: string
  prefix: string
  avgMinutes: number
  effectiveAvgMinutes: number // المتوسط الفعلي المحسوب من الحركة الحقيقية
  active: boolean
}

export interface QueueTicketView {
  id: string
  code: string
  number: number
  customerName: string
  customerPhone: string
  status: TicketStatus
  source: string
  serviceId: string
  serviceName: string
  servicePrefix: string
  counterId?: string | null
  counterName?: string | null
  createdAt: string
  calledAt?: string | null
  startedAt?: string | null
  finishedAt?: string | null
  estimatedAt?: string | null
  estMinutes?: number // الدقائق المتبقية المتوقعة (لحظة إنشاء اللقطة)
  peopleAhead: number
}

export interface CounterView {
  id: string
  name: string
  serviceId?: string | null
  serviceName?: string | null
  currentTicket?: QueueTicketView | null
}

export interface TenantInfo {
  id: string
  name: string
  code: string
  category: string
  status: string
  plan: string
  planExpiresAt?: string | null
  alertMinutes: number
}

export interface QueueStats {
  waitingCount: number
  servedToday: number
  totalToday: number
  avgWaitMinutes: number | null // متوسط الانتظار الفعلي (من الحجز حتى الاستدعاء)
  avgServiceMinutes: number | null // متوسط زمن الخدمة الفعلي
}

export interface QueueSnapshot {
  tenant: TenantInfo
  services: ServiceView[]
  counters: CounterView[]
  waiting: QueueTicketView[]
  called: QueueTicketView[]
  serving: QueueTicketView[]
  recentDone: QueueTicketView[]
  stats: QueueStats
  version: number
}

// أحداث الويب سوكيت
export const SOCKET_EVENTS = {
  SNAPSHOT: 'queue:snapshot', // لقطة كاملة للغرفة tenant:{id}
  TICKET_UPDATE: 'ticket:update', // تحديث تذكرة واحدة لغرفة ticket:{id}
  TICKET_CALLED: 'ticket:called', // دورك الآن!
  TICKET_ALERT: 'ticket:alert', // تنبيه ذكي: اقترب دورك
} as const

/** اسم بديل مختصر للاستخدام في الكود */
export const SocketEvents = SOCKET_EVENTS

export function maskName(name: string): string {
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0]
  return `${parts[0]} ${parts[1]?.[0] ?? ''}.`.trim()
}

export function maskPhone(phone: string): string {
  if (phone.length < 4) return '****'
  return `${'*'.repeat(Math.max(0, phone.length - 3))}${phone.slice(-3)}`
}
