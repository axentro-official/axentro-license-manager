'use client'

// ============================================================
// لوحة التراخيص — نوافذ الحوار
// إنشاء ترخيص / تجديد / تفاصيل وسجل / استيراد من Google Sheets
// ============================================================

import { useEffect, useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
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
import { Badge } from '@/components/ui/badge'
import {
  AlertTriangle,
  CheckCircle2,
  Fingerprint,
  KeyRound,
  Loader2,
  Mail,
  MessageSquareText,
  MonitorSmartphone,
  Upload,
} from 'lucide-react'
import { computeEndDate, durationLabel, LM_UNITS, UNIT_LABELS } from '@/lib/lm-messages'
import { useToast } from '@/hooks/use-toast'
import {
  clientMessage,
  CopyBtn,
  deviceLine,
  EmailStatusNote,
  fmtDT,
  fmtRel,
  lmApi,
  locationLine,
  shortFp,
  StatusBadge,
  type LmEmailResult,
  type LmLicense,
  type LmLog,
  type LmProject,
  type LmVerifyEvent,
} from './lm-shared'
import { MaskedKey } from './masked-key'

// ============================================================
// إنشاء ترخيص جديد
// ============================================================
// عميل سابق لتعبئة تلقائية عند إنشاء ترخيص جديد
interface LmClientOption {
  name: string
  email: string | null
  lastProjectId: string | null
  licensesCount: number
}

export function CreateLicenseDialog({
  open,
  onOpenChange,
  projects,
  defaultProjectId,
  onCreated,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  projects: LmProject[]
  defaultProjectId?: string
  onCreated: () => void
}) {
  const { toast } = useToast()
  const [projectId, setProjectId] = useState(defaultProjectId ?? '')
  const [projectMode, setProjectMode] = useState<'existing' | 'new'>('existing')
  const [newProjectName, setNewProjectName] = useState('')
  const [clientName, setClientName] = useState('')
  const [clientEmail, setClientEmail] = useState('')
  const [clients, setClients] = useState<LmClientOption[]>([])
  const [clientMode, setClientMode] = useState('new') // 'new' = إدخال يدوي | رقم = عميل سابق
  const [unit, setUnit] = useState<string>('month')
  const [value, setValue] = useState('1')
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)
  const [created, setCreated] = useState<{ license: LmLicense; customerMessage: string; email?: LmEmailResult } | null>(null)

  useEffect(() => {
    if (open) {
      setProjectId(defaultProjectId ?? projects[0]?.id ?? '')
      setProjectMode('existing')
      setNewProjectName('')
      setCreated(null)
      setClientName('')
      setClientEmail('')
      setUnit('month')
      setValue('1')
      setNotes('')
      setClientMode('new')
      // قايمة العملاء السابقين — للتعبئة التلقائية
      lmApi<{ clients: LmClientOption[] }>('/api/lm/clients')
        .then((d) => setClients(d.clients))
        .catch(() => setClients([]))
    }
  }, [open])

  // اختيار عميل سابق → يجيب كل بياناته تلقائيًا: اسمه وإيميله ومشروعه
  const pickClient = (key: string) => {
    setClientMode(key)
    if (key === 'new') {
      setClientName('')
      setClientEmail('')
      return
    }
    const c = clients[Number(key)]
    if (c) {
      setClientName(c.name)
      setClientEmail(c.email ?? '')
      // تعبئة المشروع تلقائيًا من آخر ترخيص للعميل
      if (c.lastProjectId) {
        setProjectMode('existing')
        setProjectId(c.lastProjectId)
      }
    }
  }

  const submit = async () => {
    if (projectMode === 'new' && !newProjectName.trim())
      return toast({ title: 'اكتب اسم المشروع الجديد', variant: 'destructive' })
    if (projectMode === 'existing' && !projectId)
      return toast({ title: 'اختر المشروع', variant: 'destructive' })
    if (!clientName.trim()) return toast({ title: 'اكتب اسم العميل', variant: 'destructive' })
    if (unit !== 'lifetime' && (!Number(value) || Number(value) < 1))
      return toast({ title: 'اكتب عدد صحيح للمدة', variant: 'destructive' })
    setBusy(true)
    try {
      const d = await lmApi<{ license: LmLicense; customerMessage: string; email?: LmEmailResult }>('/api/lm/licenses', {
        method: 'POST',
        body: JSON.stringify({
          // مشروع جديد بالاسم اليدوي أو مشروع قائم من القايمة
          ...(projectMode === 'new' ? { newProjectName: newProjectName.trim() } : { projectId }),
          clientName: clientName.trim(),
          clientEmail: clientEmail.trim() || null,
          unit,
          value: Number(value) || 1,
          notes: notes.trim() || null,
        }),
      })
      setCreated(d)
      onCreated()
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : 'خطأ', variant: 'destructive' })
    } finally {
      setBusy(false)
    }
  }

  const mailtoHref = created?.license.clientEmail
    ? `mailto:${created.license.clientEmail}?subject=${encodeURIComponent(
        'AXENTRO® — تفعيل اشتراك جديد'
      )}&body=${encodeURIComponent(created.customerMessage)}`
    : null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-neutral-800 bg-neutral-900 text-neutral-100 sm:max-w-md max-h-[92vh] overflow-y-auto nice-scroll">
        {created ? (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-emerald-400">
                <CheckCircle2 className="h-5 w-5" /> تم إنشاء الترخيص
              </DialogTitle>
              <DialogDescription className="text-neutral-400">
                احتفظ بالمفتاح — وابعت الرسالة الجاهزة للعميل على واتساب أو البريد
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="rounded-xl border border-ax-accent/30 bg-ax-accent/5 p-4 text-center">
                <p className="text-[11px] text-neutral-400 mb-1">مفتاح الترخيص — باسم Axentro</p>
                <MaskedKey
                  value={created.license.key}
                  className="text-xl font-black tracking-widest text-ax-accent"
                />
                <div className="mt-3 flex justify-center">
                  <CopyBtn
                    value={created.license.key}
                    label="نسخ المفتاح"
                    variant="secondary"
                    className="bg-ax-accent text-ax-btn-text hover:bg-ax-accent-dark"
                  />
                </div>
              </div>
              {/* حالة إيميل التفعيل — زى نظام الشيت القديم */}
              <EmailStatusNote email={created.email} />
              <div className="space-y-2">
                <Label className="text-xs text-neutral-400">رسالة العميل الجاهزة</Label>
                <Textarea
                  readOnly
                  value={created.customerMessage}
                  rows={10}
                  className="bg-neutral-950 border-neutral-800 text-xs leading-6 text-neutral-300"
                />
                <div className="flex gap-2">
                  <CopyBtn
                    value={created.customerMessage}
                    label="نسخ الرسالة"
                    variant="outline"
                    className="flex-1 border-neutral-700 text-neutral-200"
                  />
                  {mailtoHref ? (
                    <a href={mailtoHref} className="flex-1">
                      <Button
                        variant="outline"
                        className="w-full border-neutral-700 text-neutral-200"
                        size="sm"
                      >
                        <Mail className="h-3.5 w-3.5" /> فتح في البريد
                      </Button>
                    </a>
                  ) : null}
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button
                onClick={() => {
                  setCreated(null)
                  onOpenChange(false)
                }}
                className="w-full bg-ax-accent text-ax-btn-text hover:bg-ax-accent-dark font-bold"
              >
                تم — إغلاق
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <KeyRound className="h-5 w-5 text-ax-accent" /> إنشاء ترخيص جديد
              </DialogTitle>
              <DialogDescription className="text-neutral-400">
                المفتاح يخرج تلقائيًا بالبادئة الموحدة
                <span className="mx-1 font-bold text-ax-accent" dir="ltr">
                  AX-
                </span>
                بغض النظر عن المشروع
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3.5">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label>المشروع</Label>
                  {/* اختيار مشروع قائم أو كتابة مشروع جديد يدويًا */}
                  <div className="flex gap-1" role="group" aria-label="نوع المشروع">
                    <button
                      type="button"
                      onClick={() => setProjectMode('existing')}
                      aria-pressed={projectMode === 'existing'}
                      className={`rounded-full px-3 py-1 text-[11px] font-bold transition-colors ${
                        projectMode === 'existing'
                          ? 'bg-ax-accent text-ax-btn-text'
                          : 'bg-white/5 text-neutral-400 hover:text-white'
                      }`}
                    >
                      📁 مشروع قائم
                    </button>
                    <button
                      type="button"
                      onClick={() => setProjectMode('new')}
                      aria-pressed={projectMode === 'new'}
                      className={`rounded-full px-3 py-1 text-[11px] font-bold transition-colors ${
                        projectMode === 'new'
                          ? 'bg-ax-accent text-ax-btn-text'
                          : 'bg-white/5 text-neutral-400 hover:text-white'
                      }`}
                    >
                      ✍️ مشروع جديد
                    </button>
                  </div>
                </div>
                {projectMode === 'existing' ? (
                  <Select value={projectId} onValueChange={setProjectId}>
                    <SelectTrigger className="bg-neutral-950 border-neutral-800">
                      <SelectValue placeholder="اختر المشروع" />
                    </SelectTrigger>
                    <SelectContent className="border-neutral-800 bg-neutral-900 text-neutral-100">
                      {projects.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input
                    className="bg-neutral-950 border-neutral-800"
                    placeholder="اكتب اسم المشروع الجديد — مثال: برنامج كاشير المحل"
                    value={newProjectName}
                    onChange={(e) => setNewProjectName(e.target.value)}
                  />
                )}
                {projectMode === 'new' ? (
                  <p className="text-[10px] leading-4 text-neutral-400">
                    المشروع الجديد هيتسجّل تلقائيًا في قايمة المشاريع بعد إنشاء الترخيص.
                  </p>
                ) : null}
              </div>
              {/* عميل سابق (تعبئة تلقائية) أو عميل جديد (إدخال يدوي) */}
              {clients.length > 0 ? (
                <div className="space-y-1.5">
                  <Label>العميل</Label>
                  <Select value={clientMode} onValueChange={pickClient}>
                    <SelectTrigger className="bg-neutral-950 border-neutral-800">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="border-neutral-800 bg-neutral-900 text-neutral-100">
                      <SelectItem value="new">✍️ عميل جديد — إدخال يدوي</SelectItem>
                      {clients.map((c, i) => (
                        <SelectItem key={`${c.name}|${c.email ?? ''}`} value={String(i)}>
                          {c.name}
                          {c.email ? <span className="text-neutral-400"> — {c.email}</span> : null}
                          {c.licensesCount > 1 ? ` (${c.licensesCount} تراخيص)` : ''}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : null}
              <div className="space-y-1.5">
                <Label>اسم العميل</Label>
                <Input
                  className="bg-neutral-950 border-neutral-800"
                  placeholder="اسم المحل أو الشخص"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>
                  بريد العميل <span className="text-neutral-400 font-normal">(اختياري — لفتح رسالة جاهزة)</span>
                </Label>
                <Input
                  dir="ltr"
                  className="bg-neutral-950 border-neutral-800 text-left"
                  placeholder="example@gmail.com"
                  value={clientEmail}
                  onChange={(e) => setClientEmail(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>نوع المدة</Label>
                  <Select
                    value={unit}
                    onValueChange={(u) => {
                      setUnit(u)
                      setValue(u === 'minutes' ? '30' : u === 'hour' ? '1' : u === 'day' ? '30' : '1')
                    }}
                  >
                    <SelectTrigger className="bg-neutral-950 border-neutral-800">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="border-neutral-800 bg-neutral-900 text-neutral-100">
                      {LM_UNITS.map((u) => (
                        <SelectItem key={u} value={u}>
                          {u === 'lifetime' ? 'مدى الحياة' : UNIT_LABELS[u]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>العدد</Label>
                  <Input
                    type="number"
                    min={1}
                    dir="ltr"
                    disabled={unit === 'lifetime'}
                    className="bg-neutral-950 border-neutral-800 text-left disabled:opacity-40"
                    value={unit === 'lifetime' ? '∞' : value}
                    onChange={(e) => setValue(e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>
                  ملاحظات <span className="text-neutral-400 font-normal">(اختياري)</span>
                </Label>
                <Input
                  className="bg-neutral-950 border-neutral-800"
                  placeholder="مثال: عربون مدفوع / عرض خاص"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
              <p className="rounded-lg bg-neutral-950 border border-neutral-800 px-3 py-2 text-[11px] leading-5 text-neutral-400">
                ⏰ سيظهر الترخيص في مركز التنبيهات تلقائيًا قبل انتهائه بنسبة الإعدادات من المدة.
              </p>
            </div>
            <DialogFooter className="gap-2">
              <Button variant="ghost" onClick={() => onOpenChange(false)} className="text-neutral-400">
                إلغاء
              </Button>
              <Button
                onClick={() => void submit()}
                disabled={busy}
                className="bg-ax-accent text-ax-btn-text hover:bg-ax-accent-dark font-bold"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : '🚀 إنشاء الترخيص'}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

// ============================================================
// تجديد ترخيص
// ============================================================
export function RenewDialog({
  license,
  open,
  onOpenChange,
  onRenewed,
}: {
  license: LmLicense | null
  open: boolean
  onOpenChange: (v: boolean) => void
  onRenewed: () => void
}) {
  const { toast } = useToast()
  const [unit, setUnit] = useState('month')
  const [value, setValue] = useState('1')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ endDate: string; customerMessage: string; email?: LmEmailResult } | null>(null)

  useEffect(() => {
    if (open && license) {
      setUnit(license.durationUnit === 'lifetime' ? 'month' : license.durationUnit)
      setValue('1')
      setResult(null)
    }
  }, [open, license])

  // معاينة الانتهاء الجديد
  const previewEnd = useMemo(() => {
    if (!license) return null
    const base = license.endDate && new Date(license.endDate) > new Date() ? new Date(license.endDate) : new Date()
    return computeEndDate(unit, Number(value) || 1, base)
  }, [license, unit, value])

  const submit = async () => {
    if (!license) return
    setBusy(true)
    try {
      const d = await lmApi<{ endDate: string; customerMessage: string; email?: LmEmailResult }>(`/api/lm/licenses/${license.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ action: 'renew', unit, value: Number(value) || 1 }),
      })
      setResult(d)
      onRenewed()
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : 'خطأ', variant: 'destructive' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-neutral-800 bg-neutral-900 text-neutral-100 sm:max-w-md max-h-[92vh] overflow-y-auto nice-scroll">
        {result ? (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-emerald-400">
                <CheckCircle2 className="h-5 w-5" /> تم التجديد
              </DialogTitle>
              <DialogDescription className="text-neutral-400">
                انسخ الرسالة وابعتها للعميل — والإيميل الرسمي اتبعت تلقائيًا
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <p className="rounded-xl border border-neutral-800 bg-neutral-950 px-4 py-3 text-sm">
                الانتهاء الجديد: <span className="font-black text-emerald-400">{fmtDT(result.endDate)}</span>
              </p>
              {/* حالة إيميل التجديد */}
              <EmailStatusNote email={result.email} />
              <div className="space-y-2">
                <Label className="text-xs text-neutral-400">رسالة العميل الجاهزة</Label>
                <Textarea
                  readOnly
                  value={result.customerMessage}
                  rows={8}
                  className="bg-neutral-950 border-neutral-800 text-xs leading-6 text-neutral-300"
                />
                <CopyBtn value={result.customerMessage} label="نسخ الرسالة" variant="outline" className="w-full border-neutral-700 text-neutral-200" />
              </div>
            </div>
            <DialogFooter>
              <Button
                className="w-full bg-ax-accent text-ax-btn-text hover:bg-ax-accent-dark font-bold"
                onClick={() => {
                  setResult(null)
                  onOpenChange(false)
                }}
              >
                تم
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <CalendarIcon /> تجديد الترخيص
              </DialogTitle>
              <DialogDescription className="text-neutral-400">
                {license?.clientName} — <MaskedKey value={license?.key ?? ''} className="tnum text-neutral-400" />
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>نوع المدة المضافة</Label>
                  <Select value={unit} onValueChange={setUnit}>
                    <SelectTrigger className="bg-neutral-950 border-neutral-800">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="border-neutral-800 bg-neutral-900 text-neutral-100">
                      {LM_UNITS.filter((u) => u !== 'lifetime').map((u) => (
                        <SelectItem key={u} value={u}>
                          {UNIT_LABELS[u]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>العدد</Label>
                  <Input
                    type="number"
                    min={1}
                    dir="ltr"
                    className="bg-neutral-950 border-neutral-800 text-left"
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                  />
                </div>
              </div>
              <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-4 py-3 text-sm">
                <p className="text-neutral-400 text-xs">الانتهاء الحالي</p>
                <p className="font-bold text-neutral-200">{fmtDT(license?.endDate)}</p>
                <p className="mt-2 text-neutral-400 text-xs">الانتهاء بعد التجديد</p>
                <p className="font-black text-emerald-400">{previewEnd ? fmtDT(previewEnd.toISOString()) : '—'}</p>
              </div>
            </div>
            <DialogFooter className="gap-2">
              <Button variant="ghost" onClick={() => onOpenChange(false)} className="text-neutral-400">
                إلغاء
              </Button>
              <Button
                onClick={() => void submit()}
                disabled={busy}
                className="bg-ax-accent text-ax-btn-text hover:bg-ax-accent-dark font-bold"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'تأكيد التجديد'}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

function CalendarIcon() {
  return <span aria-hidden>🔄</span>
}

// ============================================================
// تفاصيل الترخيص (Sheet)
// ============================================================
export function DetailsSheet({
  license,
  open,
  onOpenChange,
  onChanged,
}: {
  license: LmLicense | null
  open: boolean
  onOpenChange: (v: boolean) => void
  onChanged: () => void
}) {
  const { toast } = useToast()
  const [logs, setLogs] = useState<LmLog[]>([])
  const [events, setEvents] = useState<LmVerifyEvent[]>([])
  const [loading, setLoading] = useState(true)
  // Sheet يُعاد بناؤه لكل ترخيص (key) — فيكفي التهيئة من الخاصية
  const [msgKind, setMsgKind] = useState<'welcome' | 'warning' | 'expired'>(() =>
    license ? (license.status === 'Expired' ? 'expired' : license.alertDue ? 'warning' : 'welcome') : 'warning'
  )

  useEffect(() => {
    if (open && license) {
      lmApi<{ logs: LmLog[]; events: LmVerifyEvent[] }>(`/api/lm/licenses/${license.id}`)
        .then((d) => {
          setLogs(d.logs)
          setEvents(d.events ?? [])
        })
        .catch(() => {
          setLogs([])
          setEvents([])
        })
        .finally(() => setLoading(false))
    }
  }, [open, license])

  if (!license) return null
  const message = clientMessage(msgKind, license)

  const resetDevice = async () => {
    try {
      await lmApi(`/api/lm/licenses/${license.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ action: 'resetDevice' }),
      })
      toast({ title: 'فُكّ قفل الجهاز — أول جهاز يتحقق بعدها يصبح هو المقفول عليه' })
      onChanged()
      onOpenChange(false)
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : 'خطأ', variant: 'destructive' })
    }
  }

  const markAlerted = async () => {
    try {
      await lmApi(`/api/lm/licenses/${license.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ action: 'markAlerted' }),
      })
      toast({ title: 'تم تسجيل إرسال التنبيه' })
      onChanged()
    } catch {
      /* تجاهل */
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="left" className="w-full sm:max-w-md border-neutral-800 bg-neutral-950 text-neutral-100 p-0 overflow-y-auto nice-scroll">
        <div className="p-5">
          <SheetHeader className="p-0 space-y-1">
            <SheetTitle className="flex items-center gap-2 text-lg">
              <Fingerprint className="h-5 w-5 text-ax-accent" /> تفاصيل الترخيص
            </SheetTitle>
          </SheetHeader>

          <div className="mt-5 space-y-5">
            {/* المفتاح والحالة */}
            <div className="rounded-xl border border-ax-accent/30 bg-ax-accent/5 p-4 text-center">
              <MaskedKey
                value={license.key}
                className="text-lg font-black tracking-widest text-ax-accent"
              />
              <div className="mt-2 flex items-center justify-center gap-2">
                <StatusBadge status={license.status} alertDue={license.alertDue} />
                <CopyBtn value={license.key} size="icon" className="h-7 w-7" />
              </div>
            </div>

            {/* بيانات */}
            <div className="space-y-2 text-sm">
              <Row label="العميل" value={license.clientName} />
              <Row label="البريد" value={license.clientEmail ?? '—'} ltr />
              <Row label="المشروع" value={license.projectName} />
              <Row label="المدة" value={license.durationText} />
              <Row label="البداية" value={fmtDT(license.startDate)} />
              <Row label="الانتهاء" value={license.endDate ? fmtDT(license.endDate) : 'غير محدود ♾️'} />
              {license.notes ? <Row label="ملاحظات" value={license.notes} /> : null}
            </div>

            <Separator className="bg-neutral-800" />

            {/* بيانات الجهاز — آخر تحقق (IP والموقع والنظام حرفيًا) */}
            <div className="rounded-xl border border-neutral-800 bg-neutral-900/60 p-4 space-y-2">
              <p className="flex items-center gap-2 text-sm font-bold text-neutral-200">
                <MonitorSmartphone className="h-4 w-4 text-ax-accent" /> بيانات الجهاز (آخر تحقق)
              </p>
              {license.hasDevice ? (
                <>
                  <div className="grid grid-cols-2 gap-1.5 pt-1">
                    <MiniStat label="الجهاز" value={license.deviceType ?? '—'} />
                    <MiniStat label="النظام" value={license.deviceOs ?? '—'} />
                    <MiniStat label="المتصفح" value={license.deviceBrowser ?? '—'} />
                    <MiniStat label="الشاشة" value={license.deviceScreen ?? '—'} />
                    <MiniStat label="IP" value={license.deviceIp ?? '—'} ltr />
                    <MiniStat label="الموقع" value={locationLine(license) || '—'} />
                    <MiniStat label="المنطقة الزمنية" value={license.deviceTz ?? '—'} />
                    <MiniStat label="اللغة" value={license.deviceLang ?? '—'} />
                  </div>
                  <p className="text-xs text-neutral-400 pt-1">
                    مقفول على بصمة:{' '}
                    <span className="tnum text-neutral-300" dir="ltr">
                      {shortFp(license.lastDevice ?? '')}
                    </span>
                  </p>
                  <p className="text-[11px] text-neutral-400">
                    أول تفعيل: {fmtDT(license.deviceBoundAt)} — آخر تحقق: {fmtRel(license.lastVerifyAt)} — عدد
                    التفعيلات: {license.activations}
                  </p>
                  <Button
                    size="sm"
                    variant="outline"
                    className="mt-1 w-full border-red-500/30 text-red-400 hover:bg-red-500/10"
                    onClick={() => void resetDevice()}
                  >
                    إعادة تعيين القفل (نقل لجهاز جديد)
                  </Button>
                </>
              ) : (
                <p className="text-xs text-neutral-400">
                  لسه مقفول على أي جهاز — هيقفل تلقائيًا على أول جهاز يتحقق بالمفتاح، وساعتها بيانات الجهاز كاملة
                  (IP والموقع والنظام) هتظهر هنا.
                </p>
              )}
            </div>

            <Separator className="bg-neutral-800" />

            {/* سجل التحققات — كل محاولة بالـ IP والموقع والجهاز */}
            <div>
              <p className="mb-2 text-sm font-bold text-neutral-200">سجل التحققات — IP والموقع والجهاز</p>
              {loading ? (
                <p className="text-xs text-neutral-400">جارٍ التحميل…</p>
              ) : events.length === 0 ? (
                <p className="text-xs text-neutral-400">
                  مفيش تحققات لسه — أول ما البرنامج يتحقق هتسجل هنا كل محاولة بكل بياناتها.
                </p>
              ) : (
                <ScrollArea className="max-h-72 rounded-xl border border-neutral-800 bg-neutral-900/40">
                  <div className="space-y-1.5 p-3">
                    {events.map((ev) => (
                      <div key={ev.id} className="space-y-1 rounded-lg bg-neutral-950/70 px-3 py-2">
                        <div className="flex items-center justify-between gap-2">
                          <VerifyResultBadge result={ev.result} />
                          <p className="shrink-0 text-[10px] text-neutral-400">{fmtRel(ev.createdAt)}</p>
                        </div>
                        <p className="text-[11px] text-neutral-400">
                          {ev.deviceType || ev.os || ev.browser
                            ? [ev.deviceType, ev.os, ev.browser].filter(Boolean).join(' · ')
                            : 'جهاز غير معروف'}
                          {ev.screen ? ` — شاشة ${ev.screen}` : ''}
                        </p>
                        <p className="text-[10px] text-neutral-400">
                          {ev.city || ev.country ? `📍 ${[ev.city, ev.country].filter(Boolean).join('، ')}` : '📍 موقع غير معروف'}
                          {ev.ip ? (
                            <span className="tnum" dir="ltr">
                              {' '}
                              — {ev.ip}
                            </span>
                          ) : null}
                          {ev.tz ? ` — ${ev.tz}` : ''}
                        </p>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              )}
            </div>

            <Separator className="bg-neutral-800" />

            {/* رسالة العميل */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="flex items-center gap-2 text-sm font-bold text-neutral-200">
                  <MessageSquareText className="h-4 w-4 text-ax-accent" /> رسالة العميل
                </p>
                <Select value={msgKind} onValueChange={(v) => setMsgKind(v as typeof msgKind)}>
                  <SelectTrigger className="h-8 w-36 bg-neutral-950 border-neutral-800 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="border-neutral-800 bg-neutral-900 text-neutral-100">
                    <SelectItem value="welcome">ترحيب / تفعيل</SelectItem>
                    <SelectItem value="warning">تنبيه قبل الانتهاء</SelectItem>
                    <SelectItem value="expired">إشعار انتهاء</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Textarea
                readOnly
                value={message}
                rows={11}
                className="bg-neutral-950 border-neutral-800 text-[11px] leading-6 text-neutral-300"
              />
              <div className="flex gap-2">
                <CopyBtn value={message} label="نسخ الرسالة" variant="outline" className="flex-1 border-neutral-700 text-neutral-200" />
                <Button
                  size="sm"
                  variant="outline"
                  className="flex-1 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10"
                  onClick={() => void markAlerted()}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> سجّل إنك بعتها
                </Button>
              </div>
            </div>

            <Separator className="bg-neutral-800" />

            {/* سجل النشاط */}
            <div>
              <p className="mb-2 text-sm font-bold text-neutral-200">سجل النشاط</p>
              {loading ? (
                <p className="text-xs text-neutral-400">جارٍ التحميل…</p>
              ) : logs.length === 0 ? (
                <p className="text-xs text-neutral-400">مفيش نشاط مسجل</p>
              ) : (
                <ScrollArea className="max-h-64 rounded-xl border border-neutral-800 bg-neutral-900/40">
                  <div className="space-y-1.5 p-3">
                    {logs.map((lg) => (
                      <div key={lg.id} className="flex items-start justify-between gap-2 rounded-lg bg-neutral-950/70 px-3 py-2">
                        <div>
                          <p className="text-xs font-bold text-neutral-300">{lg.actionLabel}</p>
                          {lg.detail ? <p className="text-[11px] text-neutral-400">{lg.detail}</p> : null}
                        </div>
                        <p className="shrink-0 text-[10px] text-neutral-400">{fmtRel(lg.createdAt)}</p>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              )}
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}

function Row({ label, value, ltr }: { label: string; value: string; ltr?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-neutral-900 pb-2">
      <span className="shrink-0 text-xs text-neutral-400">{label}</span>
      <span className="text-left text-xs font-bold text-neutral-200" dir={ltr ? 'ltr' : undefined}>
        {value}
      </span>
    </div>
  )
}

// خانة مصغرة لبيانات الجهاز داخل التفاصيل
function MiniStat({ label, value, ltr }: { label: string; value: string; ltr?: boolean }) {
  return (
    <div className="rounded-lg bg-neutral-950/80 border border-neutral-800/60 px-2.5 py-1.5">
      <p className="text-[9px] text-neutral-400">{label}</p>
      <p className="truncate text-[11px] font-bold text-neutral-200" dir={ltr ? 'ltr' : undefined} title={value}>
        {value}
      </p>
    </div>
  )
}

// شارة نتيجة حدث التحقق
function VerifyResultBadge({ result }: { result: string }) {
  if (result === 'active')
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-400">
        ✅ تحقق ناجح
      </span>
    )
  if (result === 'locked')
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-orange-500/30 bg-orange-500/10 px-2 py-0.5 text-[10px] font-bold text-orange-400">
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

// ============================================================
// استيراد تراخيص قديمة من Google Sheets
// ============================================================
export function ImportDialog({
  open,
  onOpenChange,
  projects,
  onImported,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  projects: LmProject[]
  onImported: () => void
}) {
  const { toast } = useToast()
  const [projectId, setProjectId] = useState('')
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ imported: number; skipped: Array<{ row: string; reason: string }> } | null>(null)

  useEffect(() => {
    if (open) {
      setProjectId(projects[0]?.id ?? '')
      setText('')
      setResult(null)
    }
  }, [open])

  const submit = async () => {
    if (!projectId) return toast({ title: 'اختر المشروع', variant: 'destructive' })
    if (!text.trim()) return toast({ title: 'الصق بيانات التراخيص', variant: 'destructive' })
    setBusy(true)
    try {
      const d = await lmApi<{ imported: number; skipped: Array<{ row: string; reason: string }> }>(
        '/api/lm/licenses/import',
        { method: 'POST', body: JSON.stringify({ projectId, text }) }
      )
      setResult(d)
      onImported()
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : 'خطأ', variant: 'destructive' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-neutral-800 bg-neutral-900 text-neutral-100 sm:max-w-lg max-h-[92vh] overflow-y-auto nice-scroll">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Upload className="h-5 w-5 text-ax-accent" /> استيراد التراخيص القديمة
          </DialogTitle>
          <DialogDescription className="text-neutral-400 leading-6">
            افتح شيت Google القديم، ظلّل الصفوف وانسخها، والصقها هنا كما هي. الأعمدة المتوقعة بنفس ترتيب الشيت:
            <span className="block mt-1 text-[11px] text-neutral-400" dir="ltr">
              license_key | client_name | client_email | start_date | duration_value | duration_unit | end_date | status | notes | … | device_fp
            </span>
          </DialogDescription>
        </DialogHeader>

        {result ? (
          <div className="space-y-3">
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-4 py-3 text-sm">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              تم استيراد <span className="font-black text-emerald-400 tnum">{result.imported}</span> ترخيص
              {result.skipped.length > 0 ? (
                <Badge variant="outline" className="border-ax-accent/30 text-ax-accent">
                  تم تجاهل {result.skipped.length}
                </Badge>
              ) : null}
            </div>
            {result.skipped.length > 0 ? (
              <div className="max-h-40 overflow-y-auto nice-scroll rounded-xl border border-neutral-800 bg-neutral-950 p-3 space-y-1">
                {result.skipped.map((s, i) => (
                  <p key={i} className="text-[11px] text-neutral-400" dir="auto">
                    <span className="text-amber-500">•</span> {s.row} — {s.reason}
                  </p>
                ))}
              </div>
            ) : null}
            <Button
              className="w-full bg-ax-accent text-ax-btn-text hover:bg-ax-accent-dark font-bold"
              onClick={() => onOpenChange(false)}
            >
              تم
            </Button>
          </div>
        ) : (
          <>
            <div className="space-y-3.5">
              <div className="space-y-1.5">
                <Label>المشروع التابع له التراخيص المستوردة</Label>
                <Select value={projectId} onValueChange={setProjectId}>
                  <SelectTrigger className="bg-neutral-950 border-neutral-800">
                    <SelectValue placeholder="اختر المشروع" />
                  </SelectTrigger>
                  <SelectContent className="border-neutral-800 bg-neutral-900 text-neutral-100">
                    {projects.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>الصق الصفوف هنا (TSV أو CSV)</Label>
                <Textarea
                  dir="ltr"
                  rows={8}
                  className="bg-neutral-950 border-neutral-800 text-left font-mono text-[11px]"
                  placeholder={'ZG-ABC12345\tصيدلية النور\nنور@example.com\t10-01-2026 02:30:00 PM\t6\tmonth\t10-07-2026 02:30:00 PM\tActive'}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                />
                <p className="flex items-start gap-1.5 text-[11px] leading-5 text-neutral-400">
                  <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0 text-amber-500" />
                  التراخيص القديمة (ZG-…) هتفضل شغالة زي ما هي — الجديدة بس اللي هتتولد باسم AX-. لو المفتاح موجود مسبقًا هيتجاهل تلقائيًا.
                </p>
              </div>
            </div>
            <DialogFooter className="gap-2">
              <Button variant="ghost" onClick={() => onOpenChange(false)} className="text-neutral-400">
                إلغاء
              </Button>
              <Button
                onClick={() => void submit()}
                disabled={busy || !text.trim()}
                className="bg-ax-accent text-ax-btn-text hover:bg-ax-accent-dark font-bold"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'استيراد'}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

// ============================================================
// تأكيد حذف ترخيص
// ============================================================
export function DeleteLicenseDialog({
  license,
  open,
  onOpenChange,
  onDeleted,
}: {
  license: LmLicense | null
  open: boolean
  onOpenChange: (v: boolean) => void
  onDeleted: () => void
}) {
  const { toast } = useToast()
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    if (!license) return
    setBusy(true)
    try {
      await lmApi(`/api/lm/licenses/${license.id}`, { method: 'DELETE' })
      toast({ title: 'تم حذف الترخيص' })
      onDeleted()
      onOpenChange(false)
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : 'خطأ', variant: 'destructive' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="border-neutral-800 bg-neutral-900 text-neutral-100">
        <AlertDialogHeader>
          <AlertDialogTitle>حذف الترخيص نهائيًا؟</AlertDialogTitle>
          <AlertDialogDescription className="text-neutral-400 leading-6">
            سيتم حذف الترخيص{' '}
            <MaskedKey
              value={license?.key ?? ''}
              className="font-bold text-neutral-200"
            />{' '}
            ({license?.clientName}) وسيتوقف العمل به فورًا. لا يمكن التراجع — الأفضل استخدام «إيقاف» إذا كان مجرد نزاع.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="border-neutral-700 bg-transparent text-neutral-300 hover:bg-neutral-800">
            إلغاء
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={(e) => {
              e.preventDefault()
              void submit()
            }}
            disabled={busy}
            className="bg-red-600 text-white hover:bg-red-500"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'حذف نهائي'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
