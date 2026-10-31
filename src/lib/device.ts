import 'server-only'

// ============================================================
// AXENTRO — استخراج بيانات جهاز العميل من الطلب
// النظام + المتصفح + نوع الجهاز من User-Agent
// IP + الدولة + المدينة من ترويسات البروكسي وخدمة ipwho.is
// كل شيء يظهر حرفيًا داخل لوحة إدارة التراخيص
// ============================================================

export interface DeviceInfo {
  os: string
  browser: string
  deviceType: string
}

export interface GeoInfo {
  country: string | null
  city: string | null
}

/** تحليل User-Agent: نظام التشغيل + المتصفح + نوع الجهاز */
export function parseUserAgent(ua: string): DeviceInfo {
  const s = ua ?? ''

  // نظام التشغيل
  let os = 'غير معروف'
  if (/Windows NT|Windows Phone/i.test(s)) os = 'Windows'
  else if (/Android/i.test(s)) os = 'Android'
  else if (/iPhone|iPod/i.test(s)) os = 'iOS'
  else if (/iPad/i.test(s)) os = 'iPadOS'
  else if (/Mac OS X|Macintosh/i.test(s)) os = 'macOS'
  else if (/Linux/i.test(s)) os = 'Linux'

  // المتصفح (الترتيب مهم — Edg قبل Chrome، وChrome قبل Safari)
  let browser = 'غير معروف'
  if (/Edg\//i.test(s)) browser = 'Edge'
  else if (/OPR\/|Opera/i.test(s)) browser = 'Opera'
  else if (/SamsungBrowser/i.test(s)) browser = 'Samsung Internet'
  else if (/Firefox\//i.test(s)) browser = 'Firefox'
  else if (/Chrome\//i.test(s)) browser = 'Chrome'
  else if (/Version\/[\d.]+.*Safari/i.test(s)) browser = 'Safari'
  else if (/Safari/i.test(s)) browser = 'Safari'
  else if (/MSIE|Trident/i.test(s)) browser = 'Internet Explorer'

  // نوع الجهاز
  let deviceType = 'كمبيوتر'
  if (/iPad|Tablet|PlayBook|Silk/i.test(s) || (/Android/i.test(s) && !/Mobi/i.test(s)))
    deviceType = 'تابلت'
  else if (/Mobi|iPhone|iPod|Windows Phone/i.test(s)) deviceType = 'موبايل'

  return { os, browser, deviceType }
}

/** هل الـ IP محلي/داخلي (لا يملك موقعًا جغرافيًا)؟ */
export function isPrivateIp(ip: string): boolean {
  if (!ip || ip === 'unknown') return true
  if (ip === '::1' || ip === '0.0.0.0') return true
  if (ip.startsWith('127.') || ip.startsWith('10.') || ip.startsWith('192.168.') || ip.startsWith('169.254.'))
    return true
  if (ip.startsWith('172.')) {
    const second = Number(ip.split('.')[1])
    if (second >= 16 && second <= 31) return true
  }
  if (ip.startsWith('fc') || ip.startsWith('fd') || ip.startsWith('fe80')) return true
  return false
}

// ---------- كاش الموقع الجغرافي (يمنع إعادة الاستعلام لكل IP) ----------
const geoCache = new Map<string, { data: GeoInfo; at: number; failed: boolean }>()
const GEO_TTL_OK = 24 * 3600 * 1000 // نجاح → كاش 24 ساعة
const GEO_TTL_FAIL = 10 * 60 * 1000 // فشل → إعادة المحاولة بعد 10 دقائق

/**
 * الموقع الجغرافي من الـ IP عبر ipwho.is (مجاني بدون مفتاح)
 * لا يعطل التحقق أبدًا: مهلة 2.5 ثانية + قيم فارغة عند الفشل
 */
export async function lookupGeo(ip: string): Promise<GeoInfo> {
  if (isPrivateIp(ip)) return { country: null, city: null }

  const hit = geoCache.get(ip)
  if (hit) {
    const ttl = hit.failed ? GEO_TTL_FAIL : GEO_TTL_OK
    if (Date.now() - hit.at < ttl) return hit.data
    geoCache.delete(ip)
  }

  try {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 2500)
    const res = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`, {
      signal: ctrl.signal,
      cache: 'no-store',
      headers: { 'User-Agent': 'Axentro-LicenseManager/1.0' },
    })
    clearTimeout(timer)
    const j = (await res.json()) as { success?: boolean; country?: string; city?: string }
    const data: GeoInfo =
      j?.success === false ? { country: null, city: null } : { country: j.country ?? null, city: j.city ?? null }
    geoCache.set(ip, { data, at: Date.now(), failed: !data.country && !data.city })
    return data
  } catch {
    const data: GeoInfo = { country: null, city: null }
    geoCache.set(ip, { data, at: Date.now(), failed: true })
    return data
  }
}

/** حقل نصي آمن من الجسم/الاستعلام (قص + تفريغ) */
export function safeField(v: unknown, max = 60): string | null {
  const s = String(v ?? '').trim().slice(0, max)
  return s || null
}
