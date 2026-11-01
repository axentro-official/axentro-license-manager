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

// ---------- الجلسات (كوكي موقّع صالح 7 أيام) ----------
const LM_SECRET = process.env.LM_SECRET ?? 'axentro-license-manager-2026'
export const LM_COOKIE = 'ax_lm_session'

function sign(payload: string): string {
  return crypto.createHmac('sha256', LM_SECRET).update(payload).digest('hex')
}

export function createSessionToken(): string {
  const exp = Date.now() + 7 * 86400000
  return `${exp}.${sign(String(exp))}`
}

export function isValidSessionToken(token: string | undefined | null): boolean {
  if (!token) return false
  const dot = token.lastIndexOf('.')
  if (dot <= 0) return false
  const expStr = token.slice(0, dot)
  const sig = token.slice(dot + 1)
  const exp = Number(expStr)
  if (!Number.isFinite(exp) || exp < Date.now()) return false
  try {
    return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(sign(expStr)))
  } catch {
    return false
  }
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
    // كلمة المرور الافتراضية الموروثة من نظام Google Sheets القديم
    create: { id: 'app', passwordHash: hashPassword('ZG2026@'), alertPercent: 20 },
  })
}

export function isDefaultPassword(storedHash: string): boolean {
  return verifyPassword('ZG2026@', storedHash)
}

// ---------- التهيئة الأولى (مشاريع افتراضية) ----------
export async function ensureProjectsSeeded(): Promise<void> {
  const count = await db.project.count()
  if (count > 0) return
  try {
    await db.project.createMany({
      data: [
        {
          name: 'زجاجه هوم (ZOGAGA HOME)',
          description: 'برنامج إدارة الزجاج والأبواب — أول مشروع قديم (تراخيصه القديمة بمفتاح ZG-)',
        },
        {
          name: 'Axentro Queue — نظام الطوابير',
          description: 'منصة إدارة الطوابير والحجز اللحظي الذكي للعيادات والمختبرات',
        },
      ],
    })
  } catch (e) {
    // سباق مع تهيئة متزامنة من خادم آخر — المشاريع أُنشئت بالفعل
    if (!String(e).includes('Unique constraint')) throw e
  }
}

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
    case 'imported':
      return 'استيراد'
    case 'edited':
      return 'تعديل بيانات'
    default:
      return action
  }
}
