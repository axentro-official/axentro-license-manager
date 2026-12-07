'use client'

import { useState } from 'react'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import {
  Ban,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  Fingerprint,
  FolderKanban,
  Globe2,
  Loader2,
  Mail,
  MonitorSmartphone,
  RefreshCw,
  RotateCcw,
  Trash2,
  UserRound,
} from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { CopyBtn, deviceLine, fmtDT, fmtRel, leftText, lmApi, locationLine, StatusBadge, type LmLicense } from './lm-shared'
import { MaskedKey } from './masked-key'

function usedPercent(l: LmLicense): number | null {
  if (!l.endDate) return null
  const start = new Date(l.startDate).getTime()
  const end = new Date(l.endDate).getTime()
  if (!(end > start)) return null
  return Math.min(100, Math.max(0, Math.round(((Date.now() - start) / (end - start)) * 100)))
}

function Row({ icon: Icon, label, children }: { icon: typeof UserRound; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 py-2.5">
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/5">
        <Icon className="h-4 w-4 text-neutral-400" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] text-neutral-500">{label}</p>
        <div className="mt-0.5 text-sm text-neutral-200">{children}</div>
      </div>
    </div>
  )
}

export default function LicenseQuickView({
  license,
  open,
  onOpenChange,
  onOpenDetails,
  onRenew,
  onDelete,
  onChanged,
}: {
  license: LmLicense | null
  open: boolean
  onOpenChange: (v: boolean) => void
  onOpenDetails: (id: string) => void
  onRenew: (l: LmLicense) => void
  onDelete: (l: LmLicense) => void
  onChanged: () => void
}) {
  const { toast } = useToast()
  const [busy, setBusy] = useState<string | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)

  const act = async (action: 'suspend' | 'activate' | 'resetDevice') => {
    if (!license || busy) return
    setBusy(action)
    try {
      await lmApi(`/api/lm/licenses/${license.id}`, { method: 'PATCH', body: JSON.stringify({ action }) })
      toast({
        title:
          action === 'suspend'
            ? 'تم إيقاف الترخيص'
            : action === 'activate'
              ? 'تم تفعيل الترخيص'
              : 'تم فك ارتباط الجهاز، الترخيص جاهز للتفعيل على جهاز جديد',
      })
      setConfirmReset(false)
      onChanged()
      onOpenChange(false)
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : 'حدث خطأ', variant: 'destructive' })
    } finally {
      setBusy(null)
    }
  }

  const l = license
  const pct = l ? usedPercent(l) : null

  return (
    <Sheet
      open={open}
      onOpenChange={(v) => {
        if (!v) setConfirmReset(false)
        onOpenChange(v)
      }}
    >
      <SheetContent
        side="left"
        className="nice-scroll flex w-full flex-col gap-0 overflow-y-auto border-white/10 bg-neutral-950 p-0 text-neutral-100 sm:max-w-md"
      >
        {l ? (
          <>
            <SheetHeader className="safe-pt space-y-3 border-b border-white/10 bg-gradient-to-b from-ax-accent/[0.06] to-transparent p-5 text-right">
              <div className="flex items-center justify-between gap-3 ps-10">
                <StatusBadge status={l.status} alertDue={l.alertDue} />
                <span className="text-[11px] text-neutral-500">
                  آخر تحقق: {l.lastVerifyAt ? fmtRel(l.lastVerifyAt) : 'لم يتحقق بعد'}
                </span>
              </div>
              <SheetTitle className="text-lg font-black text-neutral-100">{l.clientName}</SheetTitle>
              <SheetDescription asChild>
                <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-black/40 px-3 py-2">
                  <MaskedKey value={l.key} className="flex-1 text-xs font-bold text-ax-accent" />
                  <CopyBtn value={l.key} size="icon" className="h-7 w-7 text-neutral-400 hover:text-ax-accent" />
                </div>
              </SheetDescription>
            </SheetHeader>

            <div className="flex-1 space-y-5 p-5">
              <div className="rounded-2xl border border-white/10 bg-neutral-900/60 p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-neutral-300">{l.durationText}</span>
                  <span className="text-neutral-400">
                    {l.endDate ? (l.status === 'Active' ? `متبقي ${leftText(l)}` : 'منتهي') : 'مدى الحياة'}
                  </span>
                </div>
                {pct !== null ? (
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-neutral-800" dir="ltr">
                    <div
                      className={`h-full rounded-full ${pct >= 90 ? 'bg-red-500' : pct >= 75 ? 'bg-orange-400' : 'bg-ax-accent'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                ) : null}
                <div className="mt-2 flex justify-between text-[11px] text-neutral-500 tnum">
                  <span>من {fmtDT(l.startDate)}</span>
                  <span>{l.endDate ? `إلى ${fmtDT(l.endDate)}` : 'بدون تاريخ انتهاء'}</span>
                </div>
              </div>

              <div className="divide-y divide-white/5 rounded-2xl border border-white/10 bg-neutral-900/40 px-4">
                <Row icon={UserRound} label="العميل">
                  {l.clientName}
                </Row>
                <Row icon={Mail} label="البريد الإلكتروني">
                  {l.clientEmail ? (
                    <span dir="ltr" className="break-all">
                      {l.clientEmail}
                    </span>
                  ) : (
                    <span className="text-neutral-500">غير مسجل</span>
                  )}
                </Row>
                <Row icon={FolderKanban} label="المشروع">
                  {l.projectName}
                </Row>
                <Row icon={CalendarClock} label="تاريخ الإنشاء">
                  <span className="tnum">{fmtDT(l.startDate)}</span>
                </Row>
              </div>

              <div className="rounded-2xl border border-white/10 bg-neutral-900/40 p-4">
                <div className="mb-3 flex items-center justify-between">
                  <p className="flex items-center gap-2 text-sm font-extrabold text-neutral-200">
                    <Fingerprint className="h-4 w-4 text-ax-accent" /> الجهاز المرتبط
                  </p>
                  <span className={`text-[11px] font-bold ${l.hasDevice ? 'text-emerald-400' : 'text-neutral-500'}`}>
                    {l.hasDevice ? 'مقفول على جهاز واحد' : 'لم يُفعّل بعد'}
                  </span>
                </div>
                {l.hasDevice ? (
                  <div className="space-y-2 text-xs text-neutral-300">
                    {deviceLine(l) ? (
                      <p className="flex items-center gap-2">
                        <MonitorSmartphone className="h-3.5 w-3.5 text-neutral-500" /> {deviceLine(l)}
                      </p>
                    ) : null}
                    {locationLine(l) ? (
                      <p className="flex items-center gap-2">
                        <Globe2 className="h-3.5 w-3.5 text-neutral-500" /> {locationLine(l)}
                        {l.deviceIp ? (
                          <span className="text-neutral-500 tnum" dir="ltr">
                            ({l.deviceIp})
                          </span>
                        ) : null}
                      </p>
                    ) : null}
                    <p className="text-neutral-500">
                      مرتبط منذ <span className="tnum">{fmtDT(l.deviceBoundAt)}</span>، عدد مرات التفعيل {l.activations}
                    </p>
                  </div>
                ) : (
                  <p className="text-xs leading-6 text-neutral-500">
                    أول جهاز يستخدم المفتاح هيتقفل عليه تلقائيًا، وأي جهاز تاني هيترفض.
                  </p>
                )}
              </div>

              {l.notes ? (
                <div className="rounded-2xl border border-white/10 bg-neutral-900/40 p-4">
                  <p className="mb-1 text-[11px] text-neutral-500">ملاحظات</p>
                  <p className="whitespace-pre-wrap text-sm leading-7 text-neutral-300">{l.notes}</p>
                </div>
              ) : null}
            </div>

            <div className="safe-pb sticky bottom-0 space-y-2 border-t border-white/10 bg-neutral-950/95 p-4 backdrop-blur">
              {confirmReset ? (
                <div className="space-y-2 rounded-xl border border-orange-500/30 bg-orange-500/5 p-3">
                  <p className="text-xs leading-6 text-orange-200">
                    فك ارتباط الجهاز هيسمح بتفعيل المفتاح على جهاز جديد واحد فقط. متأكد؟
                  </p>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      className="flex-1 bg-orange-500 font-bold text-black hover:bg-orange-400"
                      disabled={busy === 'resetDevice'}
                      onClick={() => void act('resetDevice')}
                    >
                      {busy === 'resetDevice' ? <Loader2 className="h-4 w-4 animate-spin" /> : 'تأكيد فك الارتباط'}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-neutral-400"
                      onClick={() => setConfirmReset(false)}
                    >
                      إلغاء
                    </Button>
                  </div>
                </div>
              ) : null}
              <div className="grid grid-cols-2 gap-2">
                <Button
                  size="sm"
                  className="bg-ax-accent font-bold text-ax-btn-text hover:bg-ax-accent-dark"
                  disabled={l.durationUnit === 'lifetime'}
                  onClick={() => onRenew(l)}
                >
                  <RefreshCw className="h-4 w-4" /> تجديد
                </Button>
                {l.status === 'Active' ? (
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-orange-500/40 text-orange-300 hover:bg-orange-500/10"
                    disabled={!!busy}
                    onClick={() => void act('suspend')}
                  >
                    {busy === 'suspend' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Ban className="h-4 w-4" />} إيقاف
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10"
                    disabled={!!busy || l.status === 'Expired'}
                    onClick={() => void act('activate')}
                  >
                    {busy === 'activate' ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}{' '}
                    تفعيل
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  className="border-neutral-700 text-neutral-300 hover:bg-neutral-800"
                  disabled={!l.hasDevice || !!busy}
                  onClick={() => setConfirmReset(true)}
                >
                  <RotateCcw className="h-4 w-4" /> فك ارتباط الجهاز
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="border-red-500/40 text-red-300 hover:bg-red-500/10"
                  onClick={() => onDelete(l)}
                >
                  <Trash2 className="h-4 w-4" /> حذف
                </Button>
              </div>
              <Button
                size="sm"
                variant="ghost"
                className="w-full text-neutral-300 hover:bg-white/5"
                onClick={() => onOpenDetails(l.id)}
              >
                <ExternalLink className="h-4 w-4" /> الصفحة الكاملة: السجلات وعمليات التحقق
              </Button>
            </div>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
