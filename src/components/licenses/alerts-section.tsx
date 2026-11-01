'use client'

// ============================================================
// لوحة التراخيص — مركز التنبيهات
// التراخيص القاربة على الانتهاء + المنتهية (للتواصل والتجديد)
// ============================================================

import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
import { AlertTriangle, BellRing, Copy, MailCheck, ShieldX } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { fmtDT, lmApi, type LmLicense, clientMessage } from './lm-shared'
import { MaskedKey } from './masked-key'
import { timeLeftParts } from '@/lib/lm-messages'

interface AlertsData {
  expiring: LmLicense[]
  expired: LmLicense[]
  alertPercent: number
}

export default function AlertsSection({ refreshKey }: { refreshKey: number }) {
  const { toast } = useToast()
  const [data, setData] = useState<AlertsData | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    try {
      const sp = new URLSearchParams({ pageSize: '100' })
      const d = await lmApi<{ items: LmLicense[] }>(`/api/lm/licenses?${sp.toString()}`)
      const all = d.items
      const expiring = all.filter((l) => l.status === 'Active' && l.alertDue)
      const expired = all.filter((l) => l.status === 'Expired')
      const percent = await lmApi<{ alertPercent: number }>('/api/lm/settings').then((s) => s.alertPercent)
      setData({ expiring, expired, alertPercent: percent })
    } catch {
      /* تجاهل */
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load, refreshKey])

  const copyWarning = (l: LmLicense, kind: 'warning' | 'expired') => {
    const msg = clientMessage(kind, l)
    void navigator.clipboard
      .writeText(msg)
      .then(() => {
        void lmApi(`/api/lm/licenses/${l.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ action: 'markAlerted' }),
        }).catch(() => undefined)
        toast({ title: `نُسخت رسالة ${kind === 'warning' ? 'التنبيه' : 'الانتهاء'} لـ ${l.clientName} ✅` })
      })
      .catch(() => toast({ title: 'تعذر النسخ', variant: 'destructive' }))
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-black text-neutral-100">مركز التنبيهات</h1>
        <p className="text-sm text-neutral-400 mt-1">
          التراخيص اللي محتاجة تواصل دلوقتي — بتنبيه تلقائي قبل الانتهاء بنسبة {data?.alertPercent ?? 20}% من المدة
        </p>
      </div>

      {loading ? (
        <Skeleton className="h-40 rounded-2xl bg-neutral-800" />
      ) : (
        <>
          {/* قاربة على الانتهاء */}
          <Card className="border-amber-500/20 bg-neutral-900/50">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base font-extrabold text-amber-300">
                <AlertTriangle className="h-[18px] w-[18px]" />
                قاربت على الانتهاء ({data?.expiring.length ?? 0})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {(data?.expiring.length ?? 0) === 0 ? (
                <p className="py-6 text-center text-sm text-neutral-400">
                  <BellRing className="mx-auto mb-2 h-8 w-8 text-neutral-400" />
                  مفيش تنبيهات حاليًا — كله تحت السيطرة ✨
                </p>
              ) : (
                data!.expiring.map((l) => (
                  <div
                    key={l.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/15 bg-amber-500/5 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-neutral-200">
                        {l.clientName}
                        <span className="ml-2 text-xs font-normal text-neutral-400">{l.projectName}</span>
                      </p>
                      <p className="text-[11px] text-neutral-400" dir="ltr">
                        <MaskedKey value={l.key} className="text-[11px] text-neutral-400" buttonClassName="h-5 w-5" />
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-left">
                        <Badge variant="outline" className="border-amber-500/30 bg-amber-500/10 text-amber-300">
                          {l.endDate ? leftOf(l.endDate) : '—'}
                        </Badge>
                        <p className="mt-1 text-[10px] text-neutral-400 tnum">{fmtDT(l.endDate)}</p>
                      </div>
                      {l.alertSentAt ? (
                        <Badge
                          variant="outline"
                          className="gap-1 border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                          title={`إيميل التنبيه اتبعت ${fmtDT(l.alertSentAt)}`}
                        >
                          <MailCheck className="h-3 w-3" /> اتنبه
                        </Badge>
                      ) : null}
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-amber-500/30 text-amber-300 hover:bg-amber-500/10"
                        onClick={() => copyWarning(l, 'warning')}
                      >
                        <Copy className="h-3.5 w-3.5" /> نسخ رسالة تنبيه
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* منتهية */}
          <Card className="border-red-500/20 bg-neutral-900/50">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base font-extrabold text-red-400">
                <ShieldX className="h-[18px] w-[18px]" />
                منتهية — تحتاج تجديد ({data?.expired.length ?? 0})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {(data?.expired.length ?? 0) === 0 ? (
                <p className="py-6 text-center text-sm text-neutral-400">مفيش تراخيص منتهية 👌</p>
              ) : (
                data!.expired.map((l) => (
                  <div
                    key={l.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-500/15 bg-red-500/5 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-neutral-200">
                        {l.clientName}
                        <span className="ml-2 text-xs font-normal text-neutral-400">{l.projectName}</span>
                      </p>
                      <p className="text-[11px] text-neutral-400" dir="ltr">
                        <MaskedKey value={l.key} className="text-[11px] text-neutral-400" buttonClassName="h-5 w-5" /> — انتهى: {fmtDT(l.endDate)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      {l.alertSentAt ? (
                        <Badge
                          variant="outline"
                          className="gap-1 border-red-500/30 bg-red-500/10 text-red-300"
                          title={`إشعار الانتهاء اتبعت ${fmtDT(l.alertSentAt)}`}
                        >
                          <MailCheck className="h-3 w-3" /> اتنبه
                        </Badge>
                      ) : null}
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-red-500/30 text-red-300 hover:bg-red-500/10"
                        onClick={() => copyWarning(l, 'expired')}
                      >
                        <Copy className="h-3.5 w-3.5" /> نسخ رسالة انتهاء
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}

function leftOf(endIso: string): string {
  const p = timeLeftParts(endIso)
  if (p.totalMs <= 0) return 'انتهى'
  if (p.days > 0) return `متبقي ${p.days} يوم`
  if (p.hours > 0) return `متبقي ${p.hours} ساعة`
  return `متبقي ${p.minutes} دقيقة`
}
