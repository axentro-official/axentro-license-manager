import crypto from 'node:crypto'
import { db, dbReady } from '@/lib/db'

// إعادة تصدير الأدوات الخالصة (مشتركة مع الكلاينت)
export {
  LM_UNITS,
  UNIT_LABELS,
  durationLabel,
  unitToMs,
  computeEndDate,
  timeLeftParts,
  buildCustomerMessage,
} from '@/lib/lm-messages'
import { durationLabel, timeLeftParts } from '@/lib/lm-messages'
import type { LmUnit } from '@/lib/lm-messages'
export type { LmUnit }

// ============================================================
// AXENTRO License Manager — النواة
// كلمات مرور مشفّرة (scrypt) + جلسات موقّعة (HMAC) + مفاتيح AX-
// ============================================================

// ---------- كلمات المرور ----------
export function hashPassword(pw: string): string {
  const salt = crypto.randomBytes(16).toString('hex')
  const hash = crypto.scryptSync(pw, salt, 64).toString('hex')
  return `${salt}:${hash}`
}

export function verifyPassword(pw: string, stored: string): boolean {
  try {
    const [salt, hash] = stored.split(':')
    if (!salt || !hash) return false
    const test = crypto.scryptSync(pw, salt, 64)
    return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), test)
  } catch {
    return false
  }
}

// ---------- الجلسات ----------
// مفتاح التوقيع مشتق من LM_SECRET + هاش كلمة المرور (فيه salt عشوائي)،
// فمش ممكن تخمينه حتى لو المتغير مش مضبوط، وتغيير كلمة المرور يلغي كل الجلسات.
export const LM_COOKIE = 'ax_lm_session'
const SESSION_TTL_MS = 7 * 86400000

function sessionKey(passwordHash: string): Buffer {
  return crypto
    .createHmac('sha256', process.env.LM_SECRET ?? '')
    .update(`ax-lm-session|${passwordHash}`)
    .digest()
}

function signWith(key: Buffer, payload: string): string {
  return crypto.createHmac('sha256', key).update(payload).digest('hex')
}

export function createSessionToken(passwordHash: string): string {
  const exp = Date.now() + SESSION_TTL_MS
  const nonce = crypto.randomBytes(12).toString('hex')
  const payload = `${exp}.${nonce}`
  return `${payload}.${signWith(sessionKey(passwordHash), payload)}`
}

export function isValidSessionToken(token: string | undefined | null, passwordHash: string): boolean {
  if (!token) return false
  const parts = token.split('.')
  if (parts.length !== 3) return false
  const [expStr, nonce, sig] = parts
  const exp = Number(expStr)
  if (!Number.isFinite(exp) || exp < Date.now() || !/^[a-f0-9]{24}$/.test(nonce)) return false
  const expected = signWith(sessionKey(passwordHash), `${expStr}.${nonce}`)
  if (sig.length !== expected.length) return false
  return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))
}

// ---------- توليد مفتاح موحّد باسم Axentro ----------
// حروف بدون I/O/0/1 لتفادي الالتباس عند الإملاء هاتفيًا
const KEY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export function generateLicenseKey(): string {
  const bytes = crypto.randomBytes(12)
  let out = ''
  for (let i = 0; i < 12; i++) out += KEY_ALPHABET[bytes[i] % KEY_ALPHABET.length]
  return `AX-${out.slice(0, 4)}-${out.slice(4, 8)}-${out.slice(8, 12)}`
}

export function normalizeKey(key: string): string {
  return key.trim().toUpperCase().replace(/\s+/g, '')
}

// ---------- المدد ----------
// (المدد والرسائل معرّفة في lib/lm-messages.ts — مشتركة مع الكلاينت)

// ---------- الإعدادات (سجل واحد) ----------
export async function getLmSetting() {
  await dbReady()
  // upsert يمنع سباق أول إنشاء (طلبان متوازيان → خطأ unique)
  return db.adminSetting.upsert({
    where: { id: 'app' },
    update: {},
    // كلمة المرور الافتراضية لأول تشغيل — يُستحسن تغييرها من تبويب الرئيسية
    create: { id: 'app', passwordHash: hashPassword('ZG2026@'), alertPercent: 20 },
  })
}

/**
 * فحص كلمة مرور المدير مع قفل دائم في قاعدة البيانات (يسري على كل السيرفرات):
 * 10 محاولات خاطئة متتالية = قفل 15 دقيقة، ويتضاعف مع التكرار حتى 4 ساعات.
 */
export async function checkAdminPassword(
  pw: string
): Promise<{ ok: boolean; lockedMinutes: number; passwordHash: string }> {
  const setting = await getLmSetting()
  const now = new Date()
  if (setting.loginLockedUntil && setting.loginLockedUntil > now) {
    const mins = Math.max(1, Math.ceil((setting.loginLockedUntil.getTime() - now.getTime()) / 60000))
    return { ok: false, lockedMinutes: mins, passwordHash: setting.passwordHash }
  }
  if (!verifyPassword(pw, setting.passwordHash)) {
    const fails = setting.loginFails + 1
    const lockMinutes = fails >= 10 ? Math.min(240, 15 * 2 ** Math.floor((fails - 10) / 5)) : 0
    await db.adminSetting.update({
      where: { id: 'app' },
      data: {
        loginFails: fails,
        loginLockedUntil: lockMinutes ? new Date(now.getTime() + lockMinutes * 60000) : null,
      },
    })
    return { ok: false, lockedMinutes: 0, passwordHash: setting.passwordHash }
  }
  if (setting.loginFails || setting.loginLockedUntil) {
    await db.adminSetting.update({ where: { id: 'app' }, data: { loginFails: 0, loginLockedUntil: null } })
  }
  return { ok: true, lockedMinutes: 0, passwordHash: setting.passwordHash }
}

export function isDefaultPassword(storedHash: string): boolean {
  return verifyPassword('ZG2026@', storedHash)
}

// ---------- التهيئة الأولى ----------
// ملحوظة: تم إلغاء زرع المشاريع الافتراضية تلقائيًا — اللوحة تبقى فاضية تمامًا
// بعد المسح، وصاحبها ينشئ مشاريعه بنفسه من زر «مشروع جديد»

// ---------- الصيانة: تحويل المنتهية تلقائيًا + تنظيف سجل التحققات ----------
export async function runMaintenance(): Promise<number> {
  const now = new Date()
  const toExpire = await db.license.findMany({
    where: { status: 'Active', endDate: { lt: now } },
    select: { id: true },
  })
  if (toExpire.length === 0) return 0
  const ids = toExpire.map((l) => l.id)
  await db.license.updateMany({ where: { id: { in: ids } }, data: { status: 'Expired' } })
  await db.licenseLog.createMany({
    data: ids.map((id) => ({ licenseId: id, action: 'expired', detail: 'تحويل تلقائي: انتهت المدة' })),
  })
  return ids.length
}

/** حذف أحداث التحقق الأقدم من 90 يومًا (يمنع تضخم القاعدة) */
export async function pruneVerifyEvents(): Promise<void> {
  const cutoff = new Date(Date.now() - 90 * 86400000)
  await db.verifyEvent.deleteMany({ where: { createdAt: { lt: cutoff } } })
}

// ---------- سجل النشاط ----------
export async function addLog(licenseId: string | null, action: string, detail?: string) {
  await db.licenseLog.create({ data: { licenseId, action, detail: detail ?? null } })
}

export function logActionLabel(action: string): string {
  switch (action) {
    case 'created':
      return 'إنشاء ترخيص'
    case 'renewed':
      return 'تجديد'
    case 'suspended':
      return 'إيقاف'
    case 'activated':
      return 'تفعيل'
    case 'expired':
      return 'انتهاء المدة'
    case 'device_bound':
      return 'ربط جهاز'
    case 'device_denied':
      return 'محاولة من جهاز آخر'
    case 'device_reset':
      return 'إعادة تعيين الجهاز'
    case 'verified':
      return 'تحقق ناجح'
    case 'alerted':
      return 'تنبيه العميل'
    case 'edited':
      return 'تعديل بيانات'
    default:
      return action
  }
}

/** تحويل ترخيص قاعدة البيانات إلى الشكل الموحد الذي تتوقعه واجهة اللوحة */
export function serializeLicense(l: {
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
