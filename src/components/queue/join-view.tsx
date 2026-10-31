'use client'

import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Separator } from '@/components/ui/separator'
import { toast } from '@/hooks/use-toast'
import { navigate, rememberTicket } from '@/lib/navigation'
import type { QueueSnapshot, ServiceView } from '@/lib/queue-types'
import {
  ArrowRight,
  Clock3,
  Loader2,
  QrCode,
  Ticket as TicketIcon,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react'
import { useQueueSocket } from '@/hooks/use-queue-socket'

interface Props {
  tenantId?: string
  serviceId?: string
}

/**
 * شاشة دخول العميل عبر QR: اختيار الخدمة ثم الحجز الفوري
 */
export default function JoinView({ tenantId, serviceId }: Props) {
  const [snap, setSnap] = useState<QueueSnapshot | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<string | null>(serviceId ?? null)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const fetchSnap = useCallback(async () => {
    try {
      // بدون معرف منشأة في الرابط؟ استخدم أول منشأة نشطة (وضع التجربة)
      let tid = tenantId
      if (!tid) {
        const demoRes = await fetch('/api/demo-tenant', { cache: 'no-store' })
        if (!demoRes.ok) {
          setError('لا توجد منشآت مسجلة بعد')
          return
        }
        const demo = await demoRes.json()
        tid = demo.tenant.id
      }
      const res = await fetch(`/api/queue?tenantId=${tid}`, { cache: 'no-store' })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        setError(data.error ?? 'تعذر تحميل بيانات المنشأة')
        return
      }
      const data: QueueSnapshot = await res.json()
      setSnap(data)
      setError(null)
    } catch {
      setError('تعذر الاتصال بالخادم - تحقق من الإنترنت')
    } finally {
      setLoading(false)
    }
  }, [tenantId])

  useEffect(() => {
    void fetchSnap()
  }, [fetchSnap])

  // تحديث لحظي لأعداد المنتظرين
  const roomKey = tenantId ?? snap?.tenant.id ?? ''
  const connected = useQueueSocket(roomKey ? [`tenant:${roomKey}`] : [], {
    'queue:snapshot': (data) => setSnap(data as QueueSnapshot),
  })

  const activeService = snap?.services.find((s) => s.id === selected)

  const waitingCountFor = (s: ServiceView) =>
    snap?.waiting.filter((t) => t.serviceId === s.id).length ?? 0

  const submit = async () => {
    if (!snap || !selected) return
    if (!name.trim() || !phone.trim()) {
      toast({ title: 'بيانات ناقصة', description: 'اكتب اسمك ورقم موبايلك الأول', variant: 'destructive' })
      return
    }
    setSubmitting(true)
    try {
      const res = await fetch('/api/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId: snap.tenant.id,
          serviceId: selected,
          customerName: name.trim(),
          customerPhone: phone.trim(),
          source: 'qr',
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast({
          title: 'تعذر الحجز',
          description: data.error ?? 'حاول مرة أخرى',
          variant: 'destructive',
        })
        return
      }
      rememberTicket(data.ticket.code)
      navigate(`?v=ticket&c=${encodeURIComponent(data.ticket.code)}`)
    } catch {
      toast({ title: 'خطأ في الاتصال', description: 'تحقق من الإنترنت وحاول مجددًا', variant: 'destructive' })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-emerald-50/60 to-background">
      <header className="border-b bg-white/80 backdrop-blur sticky top-0 z-10">
        <div className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between">
          <button
            onClick={() => navigate('?v=home')}
            className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
            aria-label="رجوع للرئيسية"
          >
            <ArrowRight className="h-4 w-4" />
            الرئيسية
          </button>
          <span
            className={`flex items-center gap-1.5 text-xs font-medium ${connected ? 'text-emerald-600' : 'text-muted-foreground'}`}
          >
            {connected ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
            {connected ? 'تحديث لحظي' : 'جاري الاتصال...'}
          </span>
        </div>
      </header>

      <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-6 space-y-6">
        {loading ? (
          <div className="space-y-4">
            <Skeleton className="h-8 w-2/3 mx-auto" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
        ) : error ? (
          <Card>
            <CardContent className="py-10 text-center space-y-3">
              <QrCode className="h-10 w-10 mx-auto text-muted-foreground" />
              <p className="font-semibold">{error}</p>
              <Button variant="outline" onClick={() => void fetchSnap()}>
                إعادة المحاولة
              </Button>
            </CardContent>
          </Card>
        ) : !snap ? null : (
          <>
            {/* رأس المنشأة */}
            <div className="text-center space-y-1.5 pt-2">
              <Badge variant="outline" className="gap-1.5">
                <QrCode className="h-3 w-3" />
                حجز فوري بمسح QR
              </Badge>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                {snap.tenant.name}
              </h1>
              <p className="text-sm text-muted-foreground">
                {activeService
                  ? 'أكمل بياناتك وستحصل على تذكرتك فورًا'
                  : 'اختر الخدمة التي تحتاجها وسنحسب لك وقت انتظارك الفعلي'}
              </p>
            </div>

            {!activeService ? (
              /* اختيار الخدمة */
              <div className="space-y-3">
                <h2 className="text-sm font-bold text-muted-foreground px-1">الخدمات المتاحة</h2>
                {snap.services.filter((s) => s.active).length === 0 ? (
                  <Card>
                    <CardContent className="py-8 text-center text-sm text-muted-foreground">
                      لا توجد خدمات متاحة حاليًا
                    </CardContent>
                  </Card>
                ) : (
                  snap.services
                    .filter((s) => s.active)
                    .map((s) => {
                      const wc = waitingCountFor(s)
                      const est = wc * s.effectiveAvgMinutes
                      return (
                        <button
                          key={s.id}
                          onClick={() => setSelected(s.id)}
                          className="w-full text-right"
                          aria-label={`اختر خدمة ${s.name}`}
                        >
                          <Card className="hover:border-emerald-400 hover:shadow-md transition-all group">
                            <CardContent className="p-4 flex items-center justify-between gap-3">
                              <div className="space-y-1">
                                <p className="font-bold group-hover:text-emerald-700 transition-colors">
                                  {s.name}
                                </p>
                                <p className="text-xs text-muted-foreground flex items-center gap-3 flex-wrap">
                                  <span className="inline-flex items-center gap-1">
                                    <Clock3 className="h-3.5 w-3.5" />
                                    ~{s.effectiveAvgMinutes} دقيقة للعميل
                                  </span>
                                  <span className="inline-flex items-center gap-1">
                                    <Users className="h-3.5 w-3.5" />
                                    {wc} في الانتظار
                                  </span>
                                </p>
                              </div>
                              <div className="text-left shrink-0">
                                <Badge variant="secondary" className="tnum">
                                  {est > 0 ? `انتظار ~${est} د` : 'مباشر'}
                                </Badge>
                              </div>
                            </CardContent>
                          </Card>
                        </button>
                      )
                    })
                )}
              </div>
            ) : (
              /* نموذج الحجز */
              <Card className="shadow-sm">
                <CardContent className="p-5 sm:p-6 space-y-5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs text-muted-foreground">الخدمة المختارة</p>
                      <p className="font-bold text-lg text-emerald-700">{activeService.name}</p>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setSelected(null)}
                      className="text-xs"
                    >
                      تغيير
                    </Button>
                  </div>
                  <Separator />
                  <div className="space-y-2">
                    <Label htmlFor="cust-name">الاسم</Label>
                    <Input
                      id="cust-name"
                      placeholder="اكتب اسمك"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      maxLength={60}
                      autoComplete="name"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="cust-phone">رقم الموبايل</Label>
                    <Input
                      id="cust-phone"
                      type="tel"
                      inputMode="tel"
                      dir="ltr"
                      placeholder="01xxxxxxxxx"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="text-left"
                      autoComplete="tel"
                    />
                    <p className="text-xs text-muted-foreground">
                      نستخدمه لتحديد تذكرتك ومنع تكرار الحجز — بدون رسائل أو تسجيل
                    </p>
                  </div>

                  <div className="rounded-xl bg-emerald-50 border border-emerald-100 p-3.5 text-sm space-y-1.5">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">المنتظرون أمامك الآن</span>
                      <span className="font-bold tnum">{waitingCountFor(activeService)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">وقت دخولك المتوقع</span>
                      <span className="font-bold tnum text-emerald-700">
                        {(() => {
                          const wc = waitingCountFor(activeService)
                          const mins = wc * activeService.effectiveAvgMinutes
                          const t = new Date(Date.now() + mins * 60000)
                          return mins > 0
                            ? `${t.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })} (بعد ~${mins} د)`
                            : 'الآن تقريبًا'
                        })()}
                      </span>
                    </div>
                  </div>

                  <Button
                    className="w-full h-12 text-base font-bold"
                    onClick={() => void submit()}
                    disabled={submitting || !name.trim() || !phone.trim()}
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-5 w-5 animate-spin" />
                        جاري إصدار التذكرة...
                      </>
                    ) : (
                      <>
                        <TicketIcon className="h-5 w-5" />
                        احجز تذكرتك الآن
                      </>
                    )}
                  </Button>
                </CardContent>
              </Card>
            )}
          </>
        )}
      </main>

      <footer className="mt-auto py-4 text-center text-xs text-muted-foreground no-print">
        مدعوم بنظام <span className="font-bold text-emerald-700">Axentro</span> — إدارة طوابير ذكية
      </footer>
    </div>
  )
}
