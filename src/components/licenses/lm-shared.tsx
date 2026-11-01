'use client'

// ============================================================
// AXENTRO License Manager — أدوات مشتركة للواجهة
// ============================================================

import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Check, Copy } from 'lucide-react'
import { buildCustomerMessage, timeLeftParts } from '@/lib/lm-messages'

// ---------- الأنواع ----------
export interface LmLicense {
  id: string
  key: string
  clientName: string
  clientEmail: string | null
  projectId: string
  projectName: string
  durationUnit: string
  durationValue: number
  durationText: string
  startDate: string
  endDate: string | null
  status: string
  notes: string | null
  hasDevice: boolean
  deviceBoundAt: string | null
  lastDevice: string | null
  lastVerifyAt: string | null
  activations: number
  // لقطة آخر جهاز تحقق — تظهر حرفيًا في اللوحة
  deviceIp: string | null
  deviceCountry: string | null
  deviceCity: string | null
  deviceOs: string | null
  deviceBrowser: string | null
  deviceType: string | null
  deviceScreen: string | null
  deviceTz: string | null
  deviceLang: string | null
  // تاريخ إرسال إيميل التنبيه التلقائي (زي alert_sent في الشيت القديم)
  alertSentAt?: string | null
  daysLeft: number | null
  hoursLeft: number | null
  minutesLeft: number | null
  alertDue: boolean
}

// حدث تحقق مفرد — من سجل التحققات في تفاصيل الترخيص
export interface LmVerifyEvent {
  id: string
  result: string
  ip: string | null
  country: string | null
  city: string | null
  os: string | null
  browser: string | null
  deviceType: string | null
  screen: string | null
  tz: string | null
  lang: string | null
  createdAt: string
}

export interface LmProject {
  id: string
  name: string
  description: string | null
  createdAt: string
  licensesTotal?: number
  licensesActive?: number
}

export interface LmLog {
  id: string
  action: string
  actionLabel: string
  detail: string | null
  createdAt: string
  licenseKey?: string | null
  clientName?: string | null
}

// نتيجة إرسال إيميل من السيرفر (ترجع مع إنشاء/تجديد الترخيص)
export interface LmEmailResult {
  status: 'sent' | 'failed' | 'simulated'
  error?: string
}

// سجل إيميلات — يظهر في الإعدادات
export interface LmEmailLog {
  id: string
  kind: string
  kindLabel: string
  toEmail: string
  subject: string
  status: string
  statusLabel: string
  error: string | null
  licenseKey: string | null
  clientName: string | null
  createdAt: string
}

export interface LmEmailInfo {
  configured: boolean
  smtpUser: string
  smtpHost: string
  smtpPort: number
}

export interface LmOverview {
  counts: {
    total: number
    active: number
    suspended: number
    expired: number
    lifetime: number
    expiringSoon: number
    verifications24h: number
  }
  alertPercent: number
  expiring: Array<{
    id: string
    key: string
    clientName: string
    projectName: string
    endDate: string | null
    daysLeft: number
    hoursLeft: number
    minutesLeft: number
  }>
  byProject: Array<{ id: string; name: string; total: number; active: number; expired: number; suspended: number }>
  recentLogs: LmLog[]
}

// ---------- استدعاء API ----------
export async function lmApi<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    cache: 'no-store',
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    if (res.status === 401) throw new Error('UNAUTHORIZED')
    throw new Error((data as { error?: string })?.error ?? 'حدث خطأ غير متوقع')
  }
  return data as T
}

// ---------- تنسيق ----------
const dtf = new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Africa/Cairo',
})
const dfOnly = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { dateStyle: 'medium', timeZone: 'Africa/Cairo' })

export const fmtDT = (iso?: string | null) => (iso ? dtf.format(new Date(iso)) : '—')
export const fmtD = (iso?: string | null) => (iso ? dfOnly.format(new Date(iso)) : '—')

export function fmtRel(iso?: string | null): string {
  if (!iso) return '—'
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'الآن'
  if (mins < 60) return `منذ ${mins} دقيقة`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `منذ ${hours} ساعة`
  const days = Math.floor(hours / 24)
  if (days < 30) return `منذ ${days} يوم`
  return fmtD(iso)
}

export function leftText(l: { daysLeft: number | null; hoursLeft: number | null; minutesLeft: number | null }): string {
  if (l.daysLeft === null) return 'غير محدود'
  const days = l.daysLeft ?? 0
  const hours = l.hoursLeft ?? 0
  const minutes = l.minutesLeft ?? 0
  if (days <= 0 && hours <= 0) return `${minutes} دقيقة`
  if (days <= 0) return `${hours} ساعة و ${minutes} دقيقة`
  return `${days} يوم و ${hours} ساعة`
}

export function shortFp(fp: string | null | undefined): string {
  if (!fp) return '—'
  return fp.length > 14 ? `${fp.slice(0, 8)}…${fp.slice(-6)}` : fp
}

// وصف مختصر للجهاز: نوع + نظام + متصفح
export function deviceLine(d: {
  deviceType?: string | null
  deviceOs?: string | null
  deviceBrowser?: string | null
}): string {
  return [d.deviceType, d.deviceOs, d.deviceBrowser].filter(Boolean).join(' · ')
}

// موقع مختصر: مدينة، دولة
export function locationLine(d: { deviceCity?: string | null; deviceCountry?: string | null }): string {
  return [d.deviceCity, d.deviceCountry].filter(Boolean).join('، ')
}

// ---------- شارة الحالة ----------
export function StatusBadge({ status, alertDue }: { status: string; alertDue?: boolean }) {
  if (status === 'Active' && alertDue) {
    return (
      <Badge className="gap-1 border-amber-500/30 bg-amber-500/10 text-amber-400" variant="outline">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" />
        تنتهي قريبًا
      </Badge>
    )
  }
  if (status === 'Active') {
    return (
      <Badge className="gap-1 border-emerald-500/30 bg-emerald-500/10 text-emerald-400" variant="outline">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
        نشط
      </Badge>
    )
  }
  if (status === 'Suspended') {
    return (
      <Badge className="border-orange-500/30 bg-orange-500/10 text-orange-400" variant="outline">
        موقوف
      </Badge>
    )
  }
  return (
    <Badge className="border-red-500/30 bg-red-500/10 text-red-400" variant="outline">
      منتهي
    </Badge>
  )
}

// ---------- ملاحظة حالة إرسال الإيميل (بعد إنشاء/تجديد ترخيص) ----------
export function EmailStatusNote({ email }: { email?: LmEmailResult | null }) {
  if (!email) return null
  if (email.status === 'sent') {
    return (
      <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 px-4 py-2.5 text-xs leading-5 text-emerald-300">
        📧 الإيميل اتبعت بنجاح — للعميل (لو مسجّل بريده) + لإدارة Axentro
      </p>
    )
  }
  if (email.status === 'failed') {
    return (
      <p className="rounded-xl border border-red-500/30 bg-red-500/5 px-4 py-2.5 text-xs leading-5 text-red-300">
        📧 فشل إرسال الإيميل {email.error ? `— ${email.error}` : ''} — راجع إعدادات البريد
      </p>
    )
  }
  return (
    <p className="rounded-xl border border-amber-500/30 bg-amber-500/5 px-4 py-2.5 text-xs leading-5 text-amber-300">
      📧 وضع المحاكاة: البريد الصادر مش مفعّل لسه — السجل اتحفظ. فعّل الإرسال الحقيقي من: الإعدادات ← البريد الإلكتروني
    </p>
  )
}

// ---------- زر نسخ ----------
export function CopyBtn({
  value,
  label,
  size = 'sm',
  variant = 'ghost',
  className,
}: {
  value: string
  label?: string
  size?: 'sm' | 'icon' | 'default'
  variant?: 'ghost' | 'outline' | 'default' | 'secondary'
  className?: string
}) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = value
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }
  return (
    <Button type="button" size={size} variant={variant} className={className} onClick={() => void copy()} title="نسخ">
      {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
      {label ? <span className="text-xs">{copied ? 'تم النسخ' : label}</span> : null}
    </Button>
  )
}

// ---------- رسالة عميل سريعة (كلاينت) ----------
export function clientMessage(
  kind: 'welcome' | 'lifetime' | 'renewed' | 'warning' | 'expired',
  l: Pick<LmLicense, 'projectName' | 'clientName' | 'key' | 'durationUnit' | 'durationValue' | 'startDate' | 'endDate'>,
  timeLeft?: string
): string {
  return buildCustomerMessage({
    kind,
    project: l.projectName,
    clientName: l.clientName,
    key: l.key,
    unit: l.durationUnit,
    value: l.durationValue,
    start: l.startDate,
    end: l.endDate,
    timeLeft: timeLeft ?? (l.endDate
      ? leftText({
          daysLeft: timeLeftParts(l.endDate).days,
          hoursLeft: timeLeftParts(l.endDate).hours,
          minutesLeft: timeLeftParts(l.endDate).minutes,
        })
      : undefined),
  })
}
