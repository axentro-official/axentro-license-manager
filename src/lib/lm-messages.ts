// ============================================================
// AXENTRO License Manager — أدوات خالصة (تصلح للسيرفر والكلاينت)
// المدد، الرسائل الجاهزة للعملاء، تنسيق الوقت
// ============================================================

export const LM_UNITS = ['minutes', 'hour', 'day', 'month', 'year', 'lifetime'] as const
export type LmUnit = (typeof LM_UNITS)[number]

export const UNIT_LABELS: Record<string, string> = {
  minutes: 'دقيقة',
  hour: 'ساعة',
  day: 'يوم',
  month: 'شهر',
  year: 'سنة',
  lifetime: 'مدى الحياة',
}

export function durationLabel(unit: string, value: number): string {
  if (unit === 'lifetime') return 'مدى الحياة'
  return `${value} ${UNIT_LABELS[unit] ?? unit}`
}

export function unitToMs(unit: string): number {
  switch (unit) {
    case 'minutes':
      return 60000
    case 'hour':
      return 3600000
    case 'day':
      return 86400000
    case 'month':
      return 30 * 86400000
    case 'year':
      return 365 * 86400000
    default:
      return 0
  }
}

/** نهاية المدة بالتقويم (null = مدى الحياة) */
export function computeEndDate(unit: string, value: number, from: Date = new Date()): Date | null {
  if (unit === 'lifetime') return null
  const d = new Date(from)
  const v = Math.max(1, Math.floor(value || 1))
  switch (unit) {
    case 'minutes':
      d.setMinutes(d.getMinutes() + v)
      break
    case 'hour':
      d.setHours(d.getHours() + v)
      break
    case 'day':
      d.setDate(d.getDate() + v)
      break
    case 'month':
      d.setMonth(d.getMonth() + v)
      break
    case 'year':
      d.setFullYear(d.getFullYear() + v)
      break
    default:
      return null
  }
  return d
}

export function timeLeftParts(endDate: Date | string | null, now: Date = new Date()) {
  if (!endDate) return { days: 0, hours: 0, minutes: 0, totalMs: Infinity }
  const end = typeof endDate === 'string' ? new Date(endDate) : endDate
  const diffMs = end.getTime() - now.getTime()
  const total = Math.max(0, diffMs)
  return {
    days: Math.floor(total / 86400000),
    hours: Math.floor((total % 86400000) / 3600000),
    minutes: Math.floor((total % 3600000) / 60000),
    totalMs: diffMs,
  }
}

// ---------- رسائل العملاء الجاهزة (واتساب / بريد) ----------
const BRAND_FOOTER = `للتواصل والتجديد:
✉️ axentroofficial@gmail.com
🌐 axentro.site/links.html`

export type MsgKind = 'welcome' | 'lifetime' | 'renewed' | 'warning' | 'expired'

export function buildCustomerMessage(opts: {
  kind: MsgKind
  project: string
  clientName: string
  key: string
  unit: string
  value: number
  start?: Date | string | null
  end?: Date | string | null
  timeLeft?: string
}): string {
  const header = '🖤 AXENTRO® — إدارة الاشتراكات'
  const fmt = (d?: Date | string | null, withTime = false) =>
    d
      ? new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
          dateStyle: 'medium',
          ...(withTime ? { timeStyle: 'short' } : {}),
          timeZone: 'Africa/Cairo',
        }).format(new Date(d))
      : null

  if (opts.kind === 'welcome') {
    return `${header}

مرحبًا ${opts.clientName} 👋
تم تفعيل اشتراكك في برنامج «${opts.project}» بنجاح ✨

🔑 مفتاح الترخيص: ${opts.key}
⏳ المدة: ${durationLabel(opts.unit, opts.value)}
${opts.start ? `📅 تاريخ البدء: ${fmt(opts.start)}\n` : ''}${opts.end ? `📅 ينتهي في: ${fmt(opts.end, true)}\n` : ''}
⚠️ مهم: المفتاح يعمل على جهاز واحد فقط ويرتبط بأول جهاز يفعّله — لا يمكن استخدامه على جهاز آخر.

${BRAND_FOOTER}`
  }

  if (opts.kind === 'lifetime') {
    return `${header}

تهانينا ${opts.clientName} 🎉
تم تفعيل ترخيص مدى الحياة لبرنامج «${opts.project}».

🔑 مفتاح الترخيص: ${opts.key}
♾️ ينتهي: غير محدود (مفعّل للأبد)
⚠️ المفتاح يعمل على جهاز واحد فقط.

${BRAND_FOOTER}`
  }

  if (opts.kind === 'renewed') {
    return `${header}

تم تجديد اشتراك ${opts.clientName} في برنامج «${opts.project}» بنجاح 🔄

🔑 مفتاح الترخيص: ${opts.key}
⏳ المدة المضافة: ${durationLabel(opts.unit, opts.value)}
${opts.end ? `📅 الانتهاء الجديد: ${fmt(opts.end, true)}\n` : ''}
شكرًا لثقتكم المستمرة في Axentro 🖤

${BRAND_FOOTER}`
  }

  if (opts.kind === 'warning') {
    return `${header}

⚠️ تنبيه اقتراب انتهاء الاشتراك

السيد ${opts.clientName} المحترم،
اشتراككم في برنامج «${opts.project}» سينتهي قريبًا.

🔑 مفتاح الترخيص: ${opts.key}
📅 تاريخ الانتهاء: ${fmt(opts.end, true) ?? '—'}
⏳ الوقت المتبقي: ${opts.timeLeft ?? '—'}

يرجى التواصل معنا لتجديد الاشتراك قبل الانتهاء.

${BRAND_FOOTER}`
  }

  return `${header}

🛑 انتهى الاشتراك

السيد ${opts.clientName} المحترم،
انتهى اشتراككم في برنامج «${opts.project}». النظام لن يعمل إلا بعد التجديد.

🔑 مفتاح الترخيص: ${opts.key}
📅 انتهى في: ${fmt(opts.end, true) ?? '—'}

يُرجى التواصل معنا لتجديد الاشتراك.

${BRAND_FOOTER}`
}
