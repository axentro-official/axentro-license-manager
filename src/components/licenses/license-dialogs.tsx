'use client'

// ============================================================
// لوحة التراخيص — نوافذ الحوار
// إنشاء ترخيص / تجديد / حذف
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
  CheckCircle2,
  KeyRound,
  Loader2,
  Mail,
} from 'lucide-react'
import { computeEndDate, durationLabel, LM_UNITS, UNIT_LABELS } from '@/lib/lm-messages'
import { useToast } from '@/hooks/use-toast'
import {
  CopyBtn,
  EmailStatusNote,
  fmtDT,
  lmApi,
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
                  {/* ملاحظة: مدى الحياة بنعرض عنصر عرض مش حقل رقم — لأن قيمة "∞" في input من نوع number بترمي تحذير في الكونسول */}
                  {unit === 'lifetime' ? (
                    <div className="flex h-9 items-center gap-2 rounded-md border border-neutral-800 bg-neutral-950 px-3 text-sm text-neutral-400">
                      ♾️ بلا عدد — مدى الحياة
                    </div>
                  ) : (
                    <Input
                      type="number"
                      min={1}
                      dir="ltr"
                      className="bg-neutral-950 border-neutral-800 text-left"
                      value={value}
                      onChange={(e) => setValue(e.target.value)}
                    />
                  )}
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
