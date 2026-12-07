// محدد معدل في الذاكرة لكل IP (طبقة أولى). الحماية الدائمة لتسجيل الدخول في قاعدة البيانات (lm.ts).

type Bucket = { count: number; resetAt: number }

const buckets = new Map<string, Bucket>()

export function rateLimit(
  key: string,
  limit: number,
  windowMs: number
): { ok: boolean; retryAfterSec: number } {
  const now = Date.now()
  const b = buckets.get(key)

  if (!b || b.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs })
    return { ok: true, retryAfterSec: 0 }
  }

  b.count += 1
  if (b.count > limit) {
    return { ok: false, retryAfterSec: Math.max(1, Math.ceil((b.resetAt - now) / 1000)) }
  }
  return { ok: true, retryAfterSec: 0 }
}

/** تنظيف دوري يمنع تضخم الذاكرة (كل 5 دقائق) */
let lastSweep = 0
export function sweepIfNeeded(): void {
  const now = Date.now()
  if (now - lastSweep < 5 * 60000) return
  lastSweep = now
  for (const [k, b] of buckets) {
    if (b.resetAt <= now) buckets.delete(k)
  }
}

/** تصفير عداد المحاولات لمفتاح معين (يُنادى بعد نجاح الدخول) */
export function resetRateLimit(key: string): void {
  buckets.delete(key)
}

/** استخراج IP العميل من ترويسات البروكسي (Vercel / Caddy) */
export function clientIp(req: Request): string {
  // ترويسات Vercel لا يمكن للعميل تزويرها، فنقدمها على x-forwarded-for
  const vercel = req.headers.get('x-vercel-forwarded-for')
  if (vercel) return vercel.split(',')[0].trim()
  const real = req.headers.get('x-real-ip')
  if (real) return real.trim()
  const fwd = req.headers.get('x-forwarded-for')
  if (fwd) return fwd.split(',')[0].trim()
  return 'unknown'
}
