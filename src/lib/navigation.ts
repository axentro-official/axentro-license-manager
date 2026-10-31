'use client'

/**
 * تنقل داخلي سريع بين شاشات التطبيق (بدون إعادة تحميل الصفحة)
 * كل الشاشات تعيش على المسار الجذر / مع معامل v
 */
export function navigate(query: string): void {
  const qs = query.startsWith('?') ? query : `?${query}`
  window.history.pushState(null, '', `/${qs}`)
  window.dispatchEvent(new PopStateEvent('popstate'))
}

export interface AppRoute {
  v: string
  tenantId?: string
  serviceId?: string
  code?: string
}

export function parseRoute(search: string): AppRoute {
  const p = new URLSearchParams(search)
  return {
    // الافتراضي (بدون معامل) = لوحة إدارة التراخيص — منصة الطوابير على ?v=home
    v: p.get('v') ?? 'lm',
    tenantId: p.get('t') ?? undefined,
    serviceId: p.get('s') ?? undefined,
    code: p.get('c') ?? undefined,
  }
}

/** تذاكري المحفوظة محليًا (لمتابعة التذكرة بعد إغلاق الصفحة) */
const MY_TICKETS_KEY = 'dawry:my-tickets'

export function rememberTicket(code: string): void {
  try {
    const raw = localStorage.getItem(MY_TICKETS_KEY)
    const list: string[] = raw ? JSON.parse(raw) : []
    const next = [code, ...list.filter((c) => c !== code)].slice(0, 10)
    localStorage.setItem(MY_TICKETS_KEY, JSON.stringify(next))
  } catch {
    /* تجاهل */
  }
}

export function getMyTickets(): string[] {
  try {
    const raw = localStorage.getItem(MY_TICKETS_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}
