'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import type { QueueSnapshot } from '@/lib/queue-types'
import { useQueueSocket } from '@/hooks/use-queue-socket'
import { playCallChime } from '@/lib/sounds'
import { maskName } from '@/lib/queue-types'
import { BellRing, Clock, Radio } from 'lucide-react'

interface Props {
  tenantId?: string
}

/**
 * شاشة صالة الانتظار — تُعرض على شاشة داخل المكان
 * تحديث لحظي + جرس عند كل استدعاء جديد
 */
export default function DisplayView({ tenantId }: Props) {
  const [snap, setSnap] = useState<QueueSnapshot | null>(null)
  const [loading, setLoading] = useState(true)
  const [clock, setClock] = useState(new Date())
  const [flashCode, setFlashCode] = useState<string | null>(null)
  const lastCalledRef = useRef<string | null>(null)

  const fetchSnap = useCallback(async () => {
    if (!tenantId) return
    try {
      const res = await fetch(`/api/queue?tenantId=${tenantId}`, { cache: 'no-store' })
      if (res.ok) setSnap(await res.json())
    } finally {
      setLoading(false)
    }
  }, [tenantId])

  useEffect(() => {
    void fetchSnap()
  }, [fetchSnap])

  useEffect(() => {
    const t = setInterval(() => setClock(new Date()), 1000)
    return () => clearInterval(t)
  }, [])

  const connected = useQueueSocket(tenantId ? [`tenant:${tenantId}`] : [], {
    'queue:snapshot': (data) => setSnap(data as QueueSnapshot),
    'ticket:called': (data) => {
      const d = data as { code?: string }
      if (d.code && d.code !== lastCalledRef.current) {
        lastCalledRef.current = d.code
        setFlashCode(d.code)
        playCallChime()
        setTimeout(() => setFlashCode(null), 2500)
      }
    },
  })

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 p-8">
        <Skeleton className="h-12 w-64 bg-slate-800" />
        <div className="grid gap-6 mt-8 sm:grid-cols-2">
          <Skeleton className="h-48 bg-slate-800 rounded-2xl" />
          <Skeleton className="h-48 bg-slate-800 rounded-2xl" />
        </div>
      </div>
    )
  }

  if (!snap) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center">
        <p className="text-xl text-slate-400">المنشأة غير موجودة</p>
      </div>
    )
  }

  const nextUp = snap.waiting.slice(0, 6)
  const live = [...snap.called, ...snap.serving]

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col p-4 sm:p-8">
      {/* رأس الشاشة */}
      <header className="flex items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <h1 className="text-2xl sm:text-4xl font-black">{snap.tenant.name}</h1>
          <p className="text-slate-400 text-sm sm:text-base mt-1">شاشة الانتظار — التحديث لحظي</p>
        </div>
        <div className="text-left shrink-0">
          <p className="text-2xl sm:text-4xl font-black tnum">
            {clock.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}
          </p>
          <p className="text-slate-500 text-xs sm:text-sm flex items-center gap-1.5 justify-end">
            <Radio className={`h-3.5 w-3.5 ${connected ? 'text-emerald-400 animate-pulse' : 'text-slate-600'}`} />
            {connected ? 'مباشر' : 'قطع الاتصال'}
          </p>
        </div>
      </header>

      {/* النوافذ الحالية */}
      <section className="grid gap-4 sm:gap-6 mt-6 sm:grid-cols-2 lg:grid-cols-3" aria-label="النوافذ الحالية">
        {snap.counters.length === 0 && (
          <Card className="bg-slate-900 border-slate-800 sm:col-span-2 lg:col-span-3">
            <CardContent className="p-8 text-center text-slate-500">
              لا توجد نوافذ معرّفة بعد
            </CardContent>
          </Card>
        )}
        {snap.counters.map((c) => {
          const cur = c.currentTicket && ['called', 'serving'].includes(c.currentTicket.status)
            ? c.currentTicket
            : null
          const isFlashing = cur && flashCode === cur.code
          return (
            <Card
              key={c.id}
              className={`bg-gradient-to-br from-slate-900 to-slate-900/60 border-slate-800 ${isFlashing ? 'call-flash' : ''}`}
            >
              <CardContent className="p-5 sm:p-7 text-center space-y-3">
                <p className="text-slate-400 font-bold text-sm sm:text-lg">{c.name}</p>
                {cur ? (
                  <>
                    <p className="text-5xl sm:text-7xl font-black tnum text-emerald-400 tracking-wider">
                      {cur.code}
                    </p>
                    <p className="text-slate-300 text-lg sm:text-xl font-bold">
                      {maskName(cur.customerName)}
                    </p>
                    <p className="text-slate-500 text-xs sm:text-sm">{cur.serviceName}</p>
                  </>
                ) : (
                  <>
                    <p className="text-5xl sm:text-7xl font-black text-slate-700 tnum">—</p>
                    <p className="text-slate-600 text-sm">لا يوجد استدعاء حالي</p>
                  </>
                )}
              </CardContent>
            </Card>
          )
        })}
      </section>

      {/* من هم في الخدمة الآن + القادمون */}
      <section className="grid gap-4 sm:gap-6 mt-6 lg:grid-cols-2 flex-1" aria-label="قوائم الانتظار">
        <Card className="bg-slate-900/50 border-slate-800">
          <CardContent className="p-4 sm:p-5">
            <h2 className="font-bold text-slate-300 flex items-center gap-2 mb-3">
              <Clock className="h-4 w-4 text-slate-500" />
              قيد الخدمة الآن
            </h2>
            <div className="space-y-2 max-h-56 overflow-y-auto nice-scroll" dir="rtl">
              {live.length === 0 ? (
                <p className="text-slate-600 text-sm py-3 text-center">لا يوجد أحد قيد الخدمة</p>
              ) : (
                live.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between bg-slate-800/60 rounded-xl px-4 py-2.5"
                  >
                    <span className="font-black tnum text-emerald-300 text-lg">{t.code}</span>
                    <span className="text-slate-300 text-sm">{maskName(t.customerName)}</span>
                    <span className="text-slate-500 text-xs">{t.counterName ?? '—'}</span>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="bg-slate-900/50 border-slate-800">
          <CardContent className="p-4 sm:p-5">
            <h2 className="font-bold text-slate-300 flex items-center gap-2 mb-3">
              <BellRing className="h-4 w-4 text-amber-500/80" />
              التالي في الطابور
            </h2>
            <div className="space-y-2 max-h-56 overflow-y-auto nice-scroll" dir="rtl">
              {nextUp.length === 0 ? (
                <p className="text-slate-600 text-sm py-3 text-center">لا يوجد منتظرون حاليًا</p>
              ) : (
                nextUp.map((t, i) => (
                  <div
                    key={t.id}
                    className={`flex items-center justify-between rounded-xl px-4 py-2.5 ${
                      i === 0 ? 'bg-amber-500/10 border border-amber-500/30' : 'bg-slate-800/40'
                    }`}
                  >
                    <span className={`font-black tnum text-lg ${i === 0 ? 'text-amber-300' : 'text-slate-300'}`}>
                      {t.code}
                    </span>
                    <span className="text-slate-400 text-sm">{t.serviceName}</span>
                    <span className="text-slate-600 text-xs tnum">
                      {t.peopleAhead > 0 ? `بعد ${t.peopleAhead}` : 'التالي'}
                    </span>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </section>

      <footer className="pt-4 border-t border-slate-800 mt-6 text-center text-slate-600 text-xs">
        نظام Axentro — إدارة طوابير ذكية • تمت خدمة {snap.stats.servedToday} عميل اليوم بمتوسط انتظار{' '}
        {snap.stats.avgWaitMinutes ?? '—'} دقيقة
      </footer>
    </div>
  )
}
