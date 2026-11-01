'use client'

// ============================================================
// AXENTRO® License Manager — صفحة تفاصيل الترخيص المستقلة
// بديل القائمة المنبثقة: صفحة كاملة فيها كل شيء بشكل مريح ومنظم
// • المفتاح + الإجراءات • بيانات الترخيص • بيانات الجهاز (آخر تحقق)
// • سجل التحققات (اتصالات برنامج العميل) • سجل النشاط (إجراءاتك أنت)
// • رسالة العميل الجاهزة
// ============================================================

import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import {
  AlertTriangle,
  AppWindow,
  ArrowRight,
  Ban,
  CheckCircle2,
  Clock,
  Fingerprint,
  Globe,
  History,
  KeyRound,
  Languages,
  Loader2,
  MapPin,
  MessageSquareText,
  Monitor,
  MonitorSmartphone,
  Network,
  RefreshCw,
  ScrollText,
  Trash2,
} from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import {
  clientMessage,
  CopyBtn,
  fmtDT,
  fmtRel,
  leftText,
  lmApi,
  locationLine,
  shortFp,
  StatusBadge,
  type LmLicense,
  type LmLog,
  type LmVerifyEvent,
} from './lm-shared'
import { MaskedKey } from './masked-key'
import { DeleteLicenseDialog, RenewDialog } from './license-dialogs'

/** اسم اللغة من الكود — عربي ومقروء (مع رجوع آمن للأكواد القديمة/المتصفحات القديمة) */
function langName(code: string | null): string {
  if (!code) return ''
  try {
    const dn = new Intl.DisplayNames(['ar'], { type: 'language' })
    const name = dn.of(code)
    return name && name !== code ? `${name} (${code})` : code
  } catch {
    return code
  }
}

// ============================================================
export default function LicenseDetailsView({
  id,
  onBack,
  onChanged,
}: {
  id: string
  onBack: () => void
  onChanged: () => void
}) {
  const { toast } = useToast()
  const [license, setLicense] = useState<LmLicense | null>(null)
  const [logs, setLogs] = useState<LmLog[]>([])
  const [events, setEvents] = useState<LmVerifyEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [missing, setMissing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msgKind, setMsgKind] = useState<'welcome' | 'warning' | 'expired'>('welcome')
  const [renewOpen, setRenewOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [resetOpen, setResetOpen] = useState(false)

  const load = useCallback(async () => {
    try {
      const d = await lmApi<{ license: LmLicense; logs: LmLog[]; events: LmVerifyEvent[] }>(
        `/api/lm/licenses/${id}`
      )
      setLicense(d.license)
      setLogs(d.logs)
      setEvents(d.events ?? [])
      setMissing(false)
      setMsgKind(
        d.license.status === 'Expired' ? 'expired' : d.license.alertDue ? 'warning' : 'welcome'
      )
    } catch {
      setMissing(true)
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    setLoading(true)
    setLicense(null)
    void load()
  }, [load])

  /** إجراء PATCH عام — يحدّث الصفحة وقائمة التراخيص معًا */
  const patch = async (action: string, okTitle: string) => {
    setBusy(true)
    try {
      await lmApi(`/api/lm/licenses/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ action }),
      })
      toast({ title: okTitle })
      await load()
      onChanged()
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : 'خطأ', variant: 'destructive' })
    } finally {
      setBusy(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-44 rounded-xl bg-white/5" />
        <Skeleton className="h-32 w-full rounded-2xl bg-white/5" />
        <div className="grid gap-4 lg:grid-cols-5">
          <Skeleton className="h-64 rounded-2xl bg-white/5 lg:col-span-2" />
          <Skeleton className="h-64 rounded-2xl bg-white/5 lg:col-span-3" />
        </div>
      </div>
    )
  }

  if (missing || !license) {
    return (
      <div className="space-y-4 text-center">
        <div className="rounded-2xl border border-red-500/20 bg-red-500/5 p-10">
          <p className="text-sm font-bold text-red-400">الترخيص غير موجود أو تم حذفه</p>
        </div>
        <Button variant="outline" onClick={onBack} className="border-neutral-700 text-neutral-300">
          <ArrowRight className="h-4 w-4" /> رجوع للتراخيص
        </Button>
      </div>
    )
  }

  const message = clientMessage(msgKind, license)
  // هل بيانات الجهاز ناقصة؟ (نسخة البرنامج عند العميل قديمة وبتتحقق من غير بيانات كاملة)
  const deviceIncomplete =
    !license.deviceOs ||
    license.deviceOs === 'غير معروف' ||
    !license.deviceScreen ||
    !license.deviceTz ||
    !license.deviceLang

  return (
    <div className="space-y-5">
      {/* شريط الرجوع */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          variant="outline"
          onClick={onBack}
          className="border-neutral-700 text-neutral-300 hover:bg-neutral-800"
        >
          <ArrowRight className="h-4 w-4" /> رجوع للتراخيص
        </Button>
        <div className="flex items-center gap-2">
          <h1 className="text-lg font-black text-neutral-100">تفاصيل الترخيص</h1>
          <StatusBadge status={license.status} alertDue={license.alertDue} />
        </div>
      </div>

      {/* ============ كارت المفتاح ============ */}
      <div className="rounded-2xl border border-ax-accent/30 bg-ax-accent/5 p-5 text-center">
        <p className="flex items-center justify-center gap-1.5 text-[11px] text-neutral-400">
          <KeyRound className="h-3.5 w-3.5" /> مفتاح الترخيص
        </p>
        <div className="mt-2">
          <MaskedKey
            value={license.key}
            className="text-xl font-black tracking-widest text-ax-accent sm:text-2xl"
          />
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
          <CopyBtn
            value={license.key}
            label="نسخ المفتاح"
            variant="outline"
            className="border-neutral-700 text-neutral-200"
          />
          <span className="text-[11px] text-neutral-400">
            المتبقي: <span className="font-bold text-neutral-300">{leftText(license)}</span> — عدد
            التفعيلات: <span className="tnum font-bold text-neutral-300">{license.activations}</span>
          </span>
        </div>
      </div>

      {/* ============ شريط الإجراءات ============ */}
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          onClick={() => setRenewOpen(true)}
          disabled={license.durationUnit === 'lifetime'}
          className="bg-ax-accent font-bold text-ax-btn-text hover:bg-ax-accent-dark"
        >
          🔄 تجديد
        </Button>
        {license.status === 'Active' ? (
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => void patch('suspend', '🛑 تم إيقاف الترخيص')}
            className="border-orange-500/30 text-orange-400 hover:bg-orange-500/10"
          >
            <Ban className="h-4 w-4" /> إيقاف
          </Button>
        ) : (
          <Button
            size="sm"
            variant="outline"
            disabled={busy || license.status === 'Expired'}
            onClick={() => void patch('activate', '✅ تم تفعيل الترخيص')}
            className="border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10"
          >
            <CheckCircle2 className="h-4 w-4" /> تفعيل
          </Button>
        )}
        <Button
          size="sm"
          variant="outline"
          disabled={busy || !license.hasDevice}
          onClick={() => setResetOpen(true)}
          className="border-neutral-700 text-neutral-300 hover:bg-neutral-800"
        >
          <Fingerprint className="h-4 w-4" /> إعادة تعيين الجهاز
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => setDeleteOpen(true)}
          className="border-red-500/30 text-red-400 hover:bg-red-500/10"
        >
          <Trash2 className="h-4 w-4" /> حذف
        </Button>
      </div>

      {/* ============ الشبكة الرئيسية ============ */}
      <div className="grid items-start gap-4 lg:grid-cols-5">
        {/* العمود الأول: بيانات الترخيص + رسالة العميل */}
        <div className="space-y-4 lg:col-span-2">
          <Section title="بيانات الترخيص" icon={ScrollText}>
            <div className="space-y-2 text-sm">
              <Row label="العميل" value={license.clientName} />
              <Row label="البريد" value={license.clientEmail ?? '—'} ltr />
              <Row label="المشروع" value={license.projectName} />
              <Row label="المدة" value={license.durationText} />
              <Row label="البداية" value={fmtDT(license.startDate)} />
              <Row label="الانتهاء" value={license.endDate ? fmtDT(license.endDate) : 'غير محدود ♾️'} />
              {license.endDate ? <Row label="المتبقي" value={leftText(license)} /> : null}
              {license.notes ? <Row label="ملاحظات" value={license.notes} /> : null}
              {license.alertSentAt ? (
                <Row label="آخر تنبيه للعميل" value={fmtDT(license.alertSentAt)} />
              ) : null}
            </div>
          </Section>

          <Section title="رسالة العميل" icon={MessageSquareText}>
            <div className="space-y-2">
              <Select value={msgKind} onValueChange={(v) => setMsgKind(v as typeof msgKind)}>
                <SelectTrigger className="h-9 bg-neutral-950 border-neutral-800 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="border-neutral-800 bg-neutral-900 text-neutral-100">
                  <SelectItem value="welcome">ترحيب / تفعيل</SelectItem>
                  <SelectItem value="warning">تنبيه قبل الانتهاء</SelectItem>
                  <SelectItem value="expired">إشعار انتهاء</SelectItem>
                </SelectContent>
              </Select>
              <Textarea
                readOnly
                value={message}
                rows={11}
                className="nice-scroll bg-neutral-950 border-neutral-800 text-[11px] leading-6 text-neutral-300"
              />
              <div className="flex gap-2">
                <CopyBtn
                  value={message}
                  label="نسخ الرسالة"
                  variant="outline"
                  className="flex-1 border-neutral-700 text-neutral-200"
                />
                <Button
                  size="sm"
                  variant="outline"
                  className="flex-1 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10"
                  onClick={() => void patch('markAlerted', 'تم تسجيل إرسال التنبيه')}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> سجّل إنك بعتها
                </Button>
              </div>
            </div>
          </Section>
        </div>

        {/* العمود الثاني: الجهاز + السجلات */}
        <div className="space-y-4 lg:col-span-3">
          <Section title="بيانات الجهاز — آخر تحقق" icon={MonitorSmartphone}>
            {license.hasDevice ? (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <DeviceItem icon={MonitorSmartphone} label="نوع الجهاز" value={license.deviceType ?? ''} />
                  <DeviceItem icon={AppWindow} label="النظام" value={license.deviceOs ?? ''} />
                  <DeviceItem icon={Globe} label="المتصفح" value={license.deviceBrowser ?? ''} />
                  <DeviceItem icon={Monitor} label="الشاشة" value={license.deviceScreen ?? ''} ltr />
                  <DeviceItem icon={Network} label="IP" value={license.deviceIp ?? ''} ltr />
                  <DeviceItem icon={MapPin} label="الموقع" value={locationLine(license)} />
                  <DeviceItem icon={Clock} label="المنطقة الزمنية" value={license.deviceTz ?? ''} ltr />
                  <DeviceItem icon={Languages} label="اللغة" value={langName(license.deviceLang)} />
                </div>

                <div className="rounded-xl border border-neutral-800 bg-neutral-950/70 px-3 py-2.5">
                  <p className="flex items-center gap-1.5 text-[10px] text-neutral-400">
                    <Fingerprint className="h-3 w-3" /> البصمة المقفول عليها
                  </p>
                  <p className="mt-0.5 break-all text-xs font-bold text-neutral-100" dir="ltr" title={license.lastDevice ?? ''}>
                    {shortFp(license.lastDevice ?? '')}
                  </p>
                  <p className="mt-1 text-[11px] text-neutral-400">
                    أول تفعيل: {fmtDT(license.deviceBoundAt)} — آخر تحقق: {fmtRel(license.lastVerifyAt)}
                  </p>
                </div>

                {deviceIncomplete ? (
                  <p className="flex items-start gap-1.5 rounded-xl border border-amber-500/20 bg-amber-500/5 px-3 py-2 text-[11px] leading-5 text-amber-400">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    في بيانات ناقصة — يعني نسخة البرنامج المركبة عند العميل قديمة. بعد تحديث العميل
                    لآخر نسخة وأول تحقق بالبيانات هتكتمل تلقائيًا هنا.
                  </p>
                ) : null}
              </div>
            ) : (
              <p className="text-xs leading-6 text-neutral-400">
                الترخيص لسه مقفول على أي جهاز — هيقفل تلقائيًا على أول جهاز يفعّل المفتاح، وساعتها
                بيانات الجهاز كاملة (النظام والشاشة والموقع) هتظهر هنا.
              </p>
            )}
          </Section>

          <Section
            title="سجل التحققات"
            icon={History}
            count={events.length}
            hint="كل اتصال حقيقي من برنامج العميل بالـ IP والموقع والجهاز — مختلف عن سجل النشاط اللي بيسجل إجراءاتك أنت"
            onRefresh={() => void load()}
          >
            {events.length === 0 ? (
              <p className="text-xs text-neutral-400">
                مفيش تحققات لسه — أول ما البرنامج يتحقق هتتسجل هنا كل محاولة بكل بياناتها.
              </p>
            ) : (
              <div className="nice-scroll max-h-[430px] space-y-2 overflow-y-auto pl-1">
                {events.map((ev) => (
                  <div key={ev.id} className="rounded-xl border border-neutral-800 bg-neutral-950/70 px-3 py-2.5">
                    {/* الصف الأول: نتيجة التحقق + نوع الجهاز + النظام + المتصفح — كل عنصر في شارة مستقلة باتجاهه الصحيح */}
                    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <VerifyResultBadge result={ev.result} />
                        {ev.deviceType ? <InfoChip>{ev.deviceType}</InfoChip> : null}
                        {ev.os ? <InfoChip ltr>{ev.os}</InfoChip> : null}
                        {ev.browser ? <InfoChip ltr icon={Globe}>{ev.browser}</InfoChip> : null}
                        {ev.screen ? <InfoChip ltr icon={Monitor}>{ev.screen}</InfoChip> : null}
                      </div>
                      <p className="shrink-0 text-[10px] text-neutral-400">{fmtRel(ev.createdAt)}</p>
                    </div>
                    {/* الصف الثاني: الموقع والشبكة واللغة — قيم تقنية باتجاه LTR داخل صف RTL */}
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-neutral-400">
                      {ev.city || ev.country ? (
                        <span className="flex items-center gap-1">
                          <MapPin className="h-3 w-3" /> {[ev.city, ev.country].filter(Boolean).join('، ')}
                        </span>
                      ) : (
                        <span>📍 موقع غير معروف</span>
                      )}
                      {ev.ip ? <InfoChip ltr icon={Network}>{ev.ip}</InfoChip> : null}
                      {ev.tz ? <InfoChip ltr icon={Clock}>{ev.tz}</InfoChip> : null}
                      {ev.lang ? <InfoChip ltr icon={Languages}>{langName(ev.lang)}</InfoChip> : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Section>

          <Section
            title="سجل النشاط"
            icon={ScrollText}
            count={logs.length}
            hint="إجراءاتك أنت كمالك: إنشاء وتجديد وإيقاف وتفعيل وفك قفل — مختلف عن سجل التحققات"
          >
            {logs.length === 0 ? (
              <p className="text-xs text-neutral-400">مفيش نشاط مسجل</p>
            ) : (
              <div className="nice-scroll max-h-72 space-y-2 overflow-y-auto pl-1">
                {logs.map((lg) => (
                  <div
                    key={lg.id}
                    className="flex items-start justify-between gap-2 rounded-xl border border-neutral-800 bg-neutral-950/70 px-3 py-2.5"
                  >
                    <div>
                      <p className="text-xs font-bold text-neutral-200">{lg.actionLabel}</p>
                      {lg.detail ? <p className="mt-0.5 text-[11px] text-neutral-400">{lg.detail}</p> : null}
                    </div>
                    <p className="shrink-0 text-[10px] text-neutral-400">{fmtRel(lg.createdAt)}</p>
                  </div>
                ))}
              </div>
            )}
          </Section>
        </div>
      </div>

      {/* ============ النوافذ ============ */}
      <RenewDialog
        license={license}
        open={renewOpen}
        onOpenChange={setRenewOpen}
        onRenewed={() => {
          void load()
          onChanged()
        }}
      />
      <DeleteLicenseDialog
        license={license}
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        onDeleted={() => {
          onChanged()
          onBack()
        }}
      />

      {/* تأكيد إعادة تعيين الجهاز */}
      <AlertDialog open={resetOpen} onOpenChange={setResetOpen}>
        <AlertDialogContent className="border-neutral-800 bg-neutral-900 text-neutral-100">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <Fingerprint className="h-5 w-5 text-ax-accent" /> فك قفل الجهاز؟
            </AlertDialogTitle>
            <AlertDialogDescription className="leading-6 text-neutral-400">
              هيتم فك قفل الترخيص من الجهاز الحالي، وأول جهاز يتحقق بالمفتاح بعدها هيبقى هو المقفول
              عليه. استخدمها بس لما تتنقل لجهاز جديد أو تبيع الترخيص لعميل تاني.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-neutral-700 bg-transparent text-neutral-300 hover:bg-neutral-800">
              إلغاء
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-ax-accent font-bold text-ax-btn-text hover:bg-ax-accent-dark"
              onClick={() => void patch('resetDevice', 'فُكّ قفل الجهاز — أول جهاز يتحقق بعدها يصبح هو المقفول عليه')}
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              نعم — فك القفل
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

// ============================================================
// مكونات صغيرة داخلية
// ============================================================

function Section({
  title,
  icon: Icon,
  hint,
  count,
  onRefresh,
  children,
}: {
  title: string
  icon: typeof ScrollText
  hint?: string
  count?: number
  onRefresh?: () => void
  children: React.ReactNode
}) {
  return (
    <section className="rounded-2xl border border-neutral-800 bg-neutral-900/50 p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-black text-neutral-100">
          <Icon className="h-4 w-4 text-ax-accent" /> {title}
          {typeof count === 'number' ? (
            <Badge variant="outline" className="tnum border-neutral-700 text-[10px] text-neutral-400">
              {count}
            </Badge>
          ) : null}
        </h2>
        {onRefresh ? (
          <Button
            size="icon"
            variant="ghost"
            className="h-7 w-7 text-neutral-400"
            onClick={onRefresh}
            aria-label="تحديث"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
        ) : null}
      </div>
      {hint ? <p className="mb-3 text-[11px] leading-5 text-neutral-400">{hint}</p> : null}
      {children}
    </section>
  )
}

function Row({ label, value, ltr }: { label: string; value: string; ltr?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-neutral-800/70 pb-2 last:border-0 last:pb-0">
      <span className="shrink-0 text-xs text-neutral-400">{label}</span>
      <span
        className="max-w-[60%] break-words text-left text-xs font-bold text-neutral-200"
        dir={ltr ? 'ltr' : undefined}
      >
        {value}
      </span>
    </div>
  )
}

function DeviceItem({
  icon: Icon,
  label,
  value,
  ltr,
}: {
  icon: typeof Globe
  label: string
  value: string
  ltr?: boolean
}) {
  const known = !!value && value !== 'غير معروف' && value !== '—' && value !== 'غير متاح'
  return (
    <div className="rounded-xl border border-neutral-800 bg-neutral-950/70 px-3 py-2.5">
      <p className="flex items-center gap-1.5 text-[10px] text-neutral-400">
        <Icon className="h-3 w-3" /> {label}
      </p>
      <p
        className={`mt-0.5 truncate text-xs font-bold ${known ? 'text-neutral-100' : 'font-normal text-neutral-500'}`}
        dir={ltr ? 'ltr' : undefined}
        title={known ? value : 'غير متاح'}
      >
        {known ? value : 'غير متاح'}
      </p>
    </div>
  )
}

/** شارة صغيرة لقيمة تقنية (نظام/متصفح/IP/شاشة) — كل قيمة في اتجاهها الصحيح داخل النص العربي */
function InfoChip({
  children,
  ltr,
  icon: Icon,
}: {
  children: React.ReactNode
  ltr?: boolean
  icon?: typeof Globe
}) {
  return (
    <span
      className="tnum inline-flex max-w-[220px] items-center gap-1 truncate rounded-md border border-neutral-700/70 bg-neutral-900/80 px-1.5 py-0.5 text-[10px] font-bold text-neutral-300"
      dir={ltr ? 'ltr' : undefined}
      title={typeof children === 'string' ? children : undefined}
    >
      {Icon ? <Icon className="h-2.5 w-2.5 shrink-0 text-neutral-500" aria-hidden="true" /> : null}
      <span className="truncate">{children}</span>
    </span>
  )
}

function VerifyResultBadge({ result }: { result: string }) {
  if (result === 'active')
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-400">
        ✅ تحقق ناجح
      </span>
    )
  if (result === 'locked')
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-red-500/30 bg-red-500/10 px-2 py-0.5 text-[10px] font-bold text-red-400">
        🔒 جهاز آخر
      </span>
    )
  if (result === 'suspended')
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-orange-500/30 bg-orange-500/10 px-2 py-0.5 text-[10px] font-bold text-orange-400">
        ⛔ موقوف
      </span>
    )
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-red-500/30 bg-red-500/10 px-2 py-0.5 text-[10px] font-bold text-red-400">
      🛑 منتهي
    </span>
  )
}
