'use client'

// لوحة التراخيص — قسم الرئيسية (إحصائيات + مؤشرات)

import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  ActivitySquare,
  AlertTriangle,
  BadgeCheck,
  Ban,
  CalendarClock,
  ChevronLeft,
  KeyRound,
  Infinity as InfinityIcon,
  RefreshCw,
  ShieldX,
} from 'lucide-react'
import {
  fmtDT,
  fmtRel,
  lmApi,
  type LmOverview,
} from './lm-shared'
import { MaskedKey } from './masked-key'

export default function OverviewSection({
  refreshKey,
  onGoTab,
}: {
  refreshKey: number
  onGoTab: (t: 'licenses' | 'alerts', status?: string, projectId?: string) => void
}) {
  const [data, setData] = useState<LmOverview | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  const load = useCallback(async () => {
    try {
      const d = await lmApi<LmOverview>('/api/lm/overview')
      setData(d)
    } catch {
      /* تجاهل */
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load, refreshKey])

  // تحديث خفيف كل 45 ثانية
  useEffect(() => {
    const t = setInterval(() => void load(), 45000)
    return () => clearInterval(t)
  }, [load])

  const c = data?.counts

  const cards = [
    { label: 'إجمالي التراخيص', value: c?.total, icon: KeyRound, tone: 'text-neutral-200', go: () => onGoTab('licenses', 'all') },
    { label: 'نشطة الآن', value: c?.active, icon: BadgeCheck, tone: 'text-emerald-400', go: () => onGoTab('licenses', 'Active') },
    {
      label: `تنتهي قريبًا (${data?.alertPercent ?? 20}%)`,
      value: c?.expiringSoon,
      icon: AlertTriangle,
      tone: 'text-amber-400',
      go: () => onGoTab('alerts'),
    },
    { label: 'منتهية', value: c?.expired, icon: ShieldX, tone: 'text-red-400', go: () => onGoTab('licenses', 'Expired') },
    { label: 'موقوفة', value: c?.suspended, icon: Ban, tone: 'text-orange-400', go: () => onGoTab('licenses', 'Suspended') },
    { label: 'مدى الحياة', value: c?.lifetime, icon: InfinityIcon, tone: 'text-violet-400', go: () => onGoTab('licenses', 'lifetime') },
  ]

  const maxProjectTotal = Math.max(1, ...(data?.byProject.map((p) => p.total) ?? [1]))

  return (
    <div className="space-y-6">
      {/* الهيدر */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-neutral-100">نظرة عامة</h1>
          <p className="text-sm text-neutral-400 mt-1">
            كل مشاريعك تحت مظلة Axentro — متابعة لحظية لحالة التراخيص
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="border-neutral-700 text-neutral-300 hover:bg-neutral-800"
          onClick={() => {
            setRefreshing(true)
            void load()
          }}
          disabled={refreshing}
        >
          <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
          تحديث
        </Button>
      </div>

      {/* كروت الإحصائيات */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {cards.map((card) => {
          const Icon = card.icon
          return (
            <Card
              key={card.label}
              role="button"
              tabIndex={0}
              aria-label={`${card.label}: عرض التفاصيل`}
              onClick={card.go}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  card.go()
                }
              }}
              className="group cursor-pointer border-neutral-800 bg-neutral-900/50 transition-all hover:-translate-y-0.5 hover:border-ax-accent/40 hover:bg-neutral-900/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent/60 active:scale-[0.98]"
            >
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <Icon className={`h-4 w-4 ${card.tone}`} />
                  {loading || card.value === undefined ? (
                    <Skeleton className="h-7 w-10 bg-neutral-800" />
                  ) : (
                    <span className={`text-2xl font-black tnum ${card.tone}`}>{card.value}</span>
                  )}
                </div>
                <p className="mt-2 flex items-center justify-between gap-1 text-[11px] font-bold text-neutral-400">
                  {card.label}
                  <ChevronLeft className="h-3.5 w-3.5 opacity-0 transition-opacity group-hover:opacity-100" />
                </p>
              </CardContent>
            </Card>
          )
        })}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* تنتهي قريبًا */}
        <Card className="border-neutral-800 bg-neutral-900/50">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base font-extrabold text-neutral-200">
              <CalendarClock className="h-4.5 w-4.5 h-[18px] w-[18px] text-amber-400" />
              تنتهي قريبًا — تواصل مع العملاء للتجديد
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {loading ? (
              <Skeleton className="h-24 rounded-xl bg-neutral-800" />
            ) : (data?.expiring.length ?? 0) === 0 ? (
              <p className="py-6 text-center text-sm text-neutral-400">
                مفيش تراخيص قاربت على الانتهاء — كل حاجة تمام
              </p>
            ) : (
              data!.expiring.map((l) => (
                <div
                  key={l.id}
                  role="button"
                  tabIndex={0}
                  onClick={(e) => {
                    if ((e.target as HTMLElement).closest('button')) return
                    onGoTab('alerts')
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') onGoTab('alerts')
                  }}
                  className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-amber-500/15 bg-amber-500/5 px-3.5 py-2.5 transition-colors hover:border-amber-500/40 hover:bg-amber-500/10"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-neutral-200">
                      {l.clientName} <span className="text-xs font-normal text-neutral-400">— {l.projectName}</span>
                    </p>
                    <p className="text-[11px] text-amber-400/90" dir="ltr">
                      <MaskedKey value={l.key} className="text-[11px] text-amber-400/90" buttonClassName="h-5 w-5" />
                    </p>
                  </div>
                  <div className="shrink-0 text-left">
                    <p className="text-xs font-black text-amber-300 tnum">
                      {l.daysLeft > 0 ? `${l.daysLeft} يوم` : l.hoursLeft > 0 ? `${l.hoursLeft} ساعة` : `${l.minutesLeft} دقيقة`}
                    </p>
                    <p className="text-[10px] text-neutral-400 tnum">{fmtDT(l.endDate)}</p>
                  </div>
                </div>
              ))
            )}
            {(data?.expiring.length ?? 0) > 0 && (
              <Button
                variant="ghost"
                size="sm"
                className="w-full text-xs text-amber-400 hover:text-amber-300"
                onClick={() => onGoTab('alerts')}
              >
                فتح مركز التنبيهات
              </Button>
            )}
          </CardContent>
        </Card>

        {/* توزيع المشاريع */}
        <Card className="border-neutral-800 bg-neutral-900/50">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base font-extrabold text-neutral-200">
              <ActivitySquare className="h-[18px] w-[18px] text-ax-accent" />
              التراخيص حسب المشروع
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3.5">
            {loading ? (
              <Skeleton className="h-24 rounded-xl bg-neutral-800" />
            ) : (
              data?.byProject.map((p) => (
                <div
                  key={p.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onGoTab('licenses', 'all', p.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') onGoTab('licenses', 'all', p.id)
                  }}
                  className="-mx-2 cursor-pointer rounded-xl px-2 py-1.5 transition-colors hover:bg-white/5"
                >
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-bold text-neutral-300">{p.name}</span>
                    <span className="text-neutral-400 tnum">
                      <span className="font-black text-emerald-400">{p.active}</span> نشط / {p.total} إجمالي
                    </span>
                  </div>
                  <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-neutral-800" dir="rtl">
                    <div
                      className="h-full bg-emerald-500/80 transition-all"
                      style={{ width: `${(p.active / maxProjectTotal) * 100}%` }}
                    />
                    <div
                      className="h-full bg-red-500/60"
                      style={{ width: `${(p.expired / maxProjectTotal) * 100}%` }}
                    />
                    <div
                      className="h-full bg-orange-500/60"
                      style={{ width: `${(p.suspended / maxProjectTotal) * 100}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* آخر النشاطات */}
      <Card className="border-neutral-800 bg-neutral-900/50">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-extrabold text-neutral-200">آخر النشاطات</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <Skeleton className="h-28 rounded-xl bg-neutral-800" />
          ) : (data?.recentLogs.length ?? 0) === 0 ? (
            <p className="py-6 text-center text-sm text-neutral-400">لسه مفيش نشاط — أنشئ أول ترخيص</p>
          ) : (
            <div className="max-h-72 space-y-1.5 overflow-y-auto nice-scroll pl-1">
              {data!.recentLogs.map((lg) => (
                <div
                  key={lg.id}
                  className="flex items-start justify-between gap-3 rounded-lg bg-neutral-950/60 px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-neutral-300">
                      {lg.actionLabel}
                      {lg.clientName ? <span className="font-normal text-neutral-400"> — {lg.clientName}</span> : null}
                    </p>
                    {lg.detail ? (
                      <p className="mt-0.5 truncate text-[11px] text-neutral-400">{lg.detail}</p>
                    ) : null}
                  </div>
                  <div className="shrink-0 text-left">
                    <p className="text-[10px] text-neutral-400">{fmtRel(lg.createdAt)}</p>
                    {lg.licenseKey ? (
                      <p className="text-[10px] text-neutral-400 tnum" dir="ltr">
                        {lg.licenseKey}
                      </p>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
