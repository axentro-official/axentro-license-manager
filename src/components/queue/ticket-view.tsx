'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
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
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { useToast } from '@/hooks/use-toast'
import { navigate } from '@/lib/navigation'
import {
  STATUS_LABELS,
  type QueueTicketView,
  type TicketStatus,
} from '@/lib/queue-types'
import { useQueueSocket } from '@/hooks/use-queue-socket'
import {
  ensureNotificationPermission,
  playApproachAlert,
  playTurnNow,
  showNotification,
  vibrate,
} from '@/lib/sounds'
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  BellRing,
  CheckCircle2,
  Clock3,
  DoorOpen,
  Loader2,
  PartyPopper,
  Stethoscope,
  Ticket as TicketIcon,
  UserX,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react'

interface Props {
  code?: string
}

const STEPS: Array<{ status: TicketStatus[]; label: string; icon: React.ElementType }> = [
  { status: ['waiting'], label: 'في الانتظار', icon: Clock3 },
  { status: ['called'], label: 'دورك الآن', icon: DoorOpen },
  { status: ['serving'], label: 'جاري الخدمة', icon: Stethoscope },
  { status: ['done'], label: 'تمت الخدمة', icon: CheckCircle2 },
]

function statusIndex(s: TicketStatus): number {
  if (s === 'waiting') return 0
  if (s === 'called') return 1
  if (s === 'serving') return 2
  return 3
}

/**
 * التذكرة الذكية الحية على موبايل العميل — تتحدث لحظيًا
 */
export default function TicketView({ code }: Props) {
  const [ticket, setTicket] = useState<QueueTicketView | null>(null)
  const [tenantName, setTenantName] = useState<string>('')
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [now, setNow] = useState(Date.now())
  const [alertInfo, setAlertInfo] = useState<{ minutesLeft: number } | null>(null)
  const [notifiedPerms, setNotifiedPerms] = useState<'granted' | 'default' | 'denied' | 'unsupported'>('default')
  const [cancelling, setCancelling] = useState(false)

  const { toast } = useToast()

  const fetchTicket = useCallback(async () => {
    if (!code) {
      setNotFound(true)
      setLoading(false)
      return
    }
    try {
      const res = await fetch(`/api/tickets?code=${encodeURIComponent(code)}`, {
        cache: 'no-store',
      })
      if (!res.ok) {
        setNotFound(true)
        return
      }
      const data = await res.json()
      setTicket(data.ticket)
      setTenantName(data.tenant?.name ?? '')
    } catch {
      toast({ title: 'خطأ في الاتصال', variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }, [code, toast])

  useEffect(() => {
    void fetchTicket()
    try {
      if (!('Notification' in window)) setNotifiedPerms('unsupported')
      else setNotifiedPerms(Notification.permission)
    } catch {
      setNotifiedPerms('unsupported')
    }
  }, [fetchTicket])

  // ساعة العد التنازلي
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])

  // ============ التحديث اللحظي عبر الويب سوكيت ============
  const connected = useQueueSocket(
    ticket ? [`ticket:${ticket.id}`] : [],
    {
      'ticket:update': (data) => {
        const t = data as QueueTicketView
        if (t.id === ticket?.id) setTicket(t)
      },
      'ticket:alert': (data) => {
        const d = data as { minutesLeft: number; type: string }
        setAlertInfo({ minutesLeft: d.minutesLeft })
        playApproachAlert()
        vibrate([300, 150, 300])
        showNotification(
          'اقترب دورك! 🔔',
          `دورك بعد ${d.minutesLeft} دقيقة تقريبًا — اتجه للمكان الآن`
        )
        void fetchTicket()
      },
      'ticket:called': (data) => {
        const d = data as { phase?: string }
        playTurnNow()
        vibrate([400, 200, 400, 200, 600])
        showNotification(
          'دورك الآن! 🎉',
          'اتجه للنافذة المحددة، الطبيب بانتظارك'
        )
        if (d.phase === 'serving') {
          void fetchTicket()
        } else {
          void fetchTicket()
        }
      },
    }
  )

  const enableNotifications = async () => {
    const ok = await ensureNotificationPermission()
    if (ok) {
      setNotifiedPerms('granted')
      toast({ title: 'تم تفعيل الإشعارات', description: 'سننبهك قبل دورك مباشرة' })
      showNotification('الإشعارات مفعلة', 'ستصلك تنبيهات دورك من هنا')
    } else {
      toast({
        title: 'لم يتم السماح بالإشعارات',
        description: 'يمكنك تفعيلها من إعدادات المتصفح لاحقًا',
        variant: 'destructive',
      })
    }
  }

  const cancelTicket = async () => {
    if (!ticket) return
    setCancelling(true)
    try {
      const res = await fetch(`/api/tickets/${ticket.id}/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'cancel' }),
      })
      if (res.ok) {
        toast({ title: 'تم إلغاء التذكرة' })
        void fetchTicket()
      } else {
        const d = await res.json().catch(() => ({}))
        toast({ title: 'تعذر الإلغاء', description: d.error, variant: 'destructive' })
      }
    } finally {
      setCancelling(false)
    }
  }

  // ============ العرض ============
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-emerald-50/60 to-background p-6">
        <div className="space-y-4 w-full max-w-sm">
          <Skeleton className="h-8 w-1/2 mx-auto" />
          <Skeleton className="h-64 w-full rounded-3xl" />
          <Skeleton className="h-12 w-full" />
        </div>
      </div>
    )
  }

  if (notFound || !ticket) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-b from-emerald-50/60 to-background p-6 gap-4 text-center">
        <TicketIcon className="h-12 w-12 text-muted-foreground" />
        <h1 className="text-xl font-bold">لا توجد تذكرة بهذا الكود</h1>
        <p className="text-sm text-muted-foreground">
          تأكد من الرابط أو امسح كود QR مرة أخرى داخل المكان
        </p>
        <Button onClick={() => navigate('?v=home')}>الصفحة الرئيسية</Button>
      </div>
    )
  }

  const st = ticket.status
  const idx = statusIndex(st)
  const activeStep = STEPS[Math.min(idx, 3)]

  const etaMs = ticket.estimatedAt ? new Date(ticket.estimatedAt).getTime() - now : 0
  const etaMins = Math.max(0, Math.floor(etaMs / 60000))
  const etaSecs = Math.max(0, Math.floor((etaMs % 60000) / 1000))
  const etaTimeStr = ticket.estimatedAt
    ? new Date(ticket.estimatedAt).toLocaleTimeString('ar-EG', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : ''

  const progress =
    ticket.estMinutes && ticket.estMinutes > 0
      ? Math.min(100, Math.max(4, 100 - (etaMins / ticket.estMinutes) * 100))
      : st === 'waiting'
        ? 85
        : 100

  const isWaiting = st === 'waiting'
  const isTurn = st === 'called'
  const isServing = st === 'serving'
  const isDone = st === 'done' || st === 'noshow' || st === 'cancelled'

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-emerald-50/70 to-background">
      {/* رأس */}
      <header className="border-b bg-white/80 backdrop-blur sticky top-0 z-10 no-print">
        <div className="max-w-md mx-auto px-4 h-14 flex items-center justify-between">
          <button
            onClick={() => navigate('?v=home')}
            className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowRightIcon />
            الرئيسية
          </button>
          <span
            className={`flex items-center gap-1.5 text-xs font-medium ${connected ? 'text-emerald-600' : 'text-amber-600'}`}
          >
            {connected ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
            {connected ? 'تحديث لحظي' : 'إعادة اتصال...'}
          </span>
        </div>
      </header>

      <main className="flex-1 w-full max-w-md mx-auto px-4 py-6 space-y-5">
        {/* شاشة "دورك الآن!" */}
        {isTurn && (
          <Card className="turn-pulse border-emerald-300 bg-gradient-to-br from-emerald-500 to-emerald-600 text-white shadow-xl">
            <CardContent className="p-6 text-center space-y-3">
              <DoorOpen className="h-12 w-12 mx-auto animate-bounce" />
              <p className="text-2xl font-black">دورك الآن!</p>
              <p className="text-sm opacity-90">
                اتجه إلى {ticket.counterName ?? 'النافذة المحددة'} — فريق {tenantName} بانتظارك
              </p>
              <div className="bg-white/20 rounded-xl py-3 px-4 text-3xl font-black tracking-widest tnum">
                {ticket.code}
              </div>
            </CardContent>
          </Card>
        )}

        {isServing && (
          <Card className="border-teal-200 bg-teal-50">
            <CardContent className="p-5 flex items-center gap-4">
              <Stethoscope className="h-9 w-9 text-teal-600 shrink-0" />
              <div>
                <p className="font-bold text-teal-800">أنت الآن في الخدمة</p>
                <p className="text-sm text-teal-700">
                  عند {ticket.counterName ?? 'الفريق'} — نتمنى لك يومًا سعيدًا
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        {isDone && (
          <Card className="border-emerald-200 bg-emerald-50/70">
            <CardContent className="p-5 text-center space-y-2">
              <PartyPopper className="h-10 w-10 mx-auto text-emerald-600" />
              <p className="font-bold text-emerald-800 text-lg">
                {st === 'done' ? 'تمت خدمتك — شكرًا لك!' : STATUS_LABELS[st]}
              </p>
              <p className="text-sm text-emerald-700">
                {st === 'done'
                  ? 'نتمنى أن تكون التجربة كانت سريعة ومريحة'
                  : 'يمكنك حجز تذكرة جديدة في أي وقت'}
              </p>
              <Button onClick={() => navigate('?v=join')} className="mt-2" variant="outline">
                حجز تذكرة جديدة
              </Button>
            </CardContent>
          </Card>
        )}

        {/* بطاقة التذكرة الحية */}
        <Card className={`shadow-md overflow-hidden ${isTurn ? 'opacity-90' : ''}`}>
          <CardContent className="p-0">
            <div className="bg-primary text-primary-foreground px-5 py-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <TicketIcon className="h-4 w-4" />
                <span className="font-bold text-sm">تذكرتك الرقمية</span>
              </div>
              <span className="text-xs opacity-90">{tenantName || 'تذكرة حية'}</span>
            </div>

            <div className="p-5 space-y-5">
              {/* الكود الضخم */}
              <div className="text-center">
                <p className="text-xs text-muted-foreground mb-1">رقم تذكرتك</p>
                <p className="text-5xl font-black tracking-wider tnum text-primary">
                  {ticket.code}
                </p>
                <Badge
                  className="mt-3"
                  variant={isTurn ? 'default' : 'secondary'}
                >
                  {STATUS_LABELS[st]}
                </Badge>
              </div>

              {/* التنبيه الذكي */}
              {isWaiting && alertInfo && (
                <div className="rounded-xl border-amber-200 bg-amber-50 p-3.5 flex items-start gap-3">
                  <BellRing className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                  <div className="text-sm">
                    <p className="font-bold text-amber-800">اقترب دورك!</p>
                    <p className="text-amber-700">
                      متبقي حوالي {alertInfo.minutesLeft} دقيقة — اتجه للمكان الآن
                      حتى تستلم دورك في معاده
                    </p>
                  </div>
                </div>
              )}

              {/* الحالة والوقت */}
              {isWaiting && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3 text-center">
                    <div className="rounded-xl bg-muted/70 p-3">
                      <p className="text-xs text-muted-foreground mb-1">أمامك الآن</p>
                      <p className="text-2xl font-black tnum">{ticket.peopleAhead}</p>
                      <p className="text-xs text-muted-foreground">شخص</p>
                    </div>
                    <div className="rounded-xl bg-emerald-50 border border-emerald-100 p-3">
                      <p className="text-xs text-muted-foreground mb-1">الدخول المتوقع</p>
                      <p className="text-lg font-black tnum text-emerald-700">
                        {etaMins > 0 || etaSecs > 0 ? `${etaMins}:${String(etaSecs).padStart(2, '0')}` : 'الآن'}
                      </p>
                      <p className="text-xs text-emerald-600/80 tnum">
                        {ticket.estMinutes && ticket.estMinutes > 0 ? `~${etaTimeStr}` : 'جاهز للدخول'}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="h-2.5 rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-l from-emerald-500 to-emerald-400 transition-all duration-1000"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                    <p className="text-xs text-muted-foreground text-center">
                      التحديث لحظيًا حسب متوسط الخدمة الفعلي — {ticket.serviceName}
                    </p>
                  </div>
                </div>
              )}

              {/* المسار */}
              <div className="flex items-center justify-between gap-1 pt-1">
                {STEPS.map((step, i) => {
                  const Icon = step.icon
                  const done = i < idx
                  const current = i === idx && !isDone
                  const skipped = st === 'noshow' && i === 1
                  return (
                    <div
                      key={step.label}
                      className={`flex flex-col items-center gap-1 flex-1 ${skipped ? 'opacity-50' : ''}`}
                    >
                      <div
                        className={`h-9 w-9 rounded-full flex items-center justify-center border-2 transition-colors ${
                          current
                            ? 'bg-primary border-primary text-primary-foreground shadow-md'
                            : done || (isDone && st === 'done')
                              ? 'bg-emerald-100 border-emerald-300 text-emerald-700'
                              : 'bg-muted border-border text-muted-foreground'
                        }`}
                      >
                        {st === 'noshow' && i === 1 ? (
                          <UserX className="h-4 w-4" />
                        ) : (
                          <Icon className="h-4 w-4" />
                        )}
                      </div>
                      <span
                        className={`text-[10px] font-medium ${
                          current ? 'text-primary font-bold' : 'text-muted-foreground'
                        }`}
                      >
                        {step.label}
                      </span>
                    </div>
                  )
                })}
              </div>

              {/* بيانات التذكرة */}
              <div className="text-xs text-muted-foreground space-y-1 border-t pt-3">
                <div className="flex justify-between">
                  <span>الخدمة</span>
                  <span className="font-medium text-foreground">{ticket.serviceName}</span>
                </div>
                <div className="flex justify-between">
                  <span>وقت الحجز</span>
                  <span className="tnum">
                    {new Date(ticket.createdAt).toLocaleTimeString('ar-EG', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                {ticket.calledAt && (
                  <div className="flex justify-between">
                    <span>وقت الاستدعاء</span>
                    <span className="tnum">
                      {new Date(ticket.calledAt).toLocaleTimeString('ar-EG', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* أزرار */}
        {!isDone && (
          <div className="space-y-2.5 no-print">
            {notifiedPerms !== 'granted' && (
              <Button
                variant="outline"
                className="w-full h-11"
                onClick={() => void enableNotifications()}
              >
                <Bell className="h-4 w-4" />
                تفعيل إشعارات الموبايل قبل دورك
              </Button>
            )}
            {isWaiting && (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="ghost" className="w-full text-muted-foreground h-11">
                    <X className="h-4 w-4" />
                    إلغاء التذكرة
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent dir="rtl">
                  <AlertDialogHeader className="text-right">
                    <AlertDialogTitle>إلغاء التذكرة؟</AlertDialogTitle>
                    <AlertDialogDescription>
                      سيتم تحرير دورك في الطابور وستحتاج لحجز تذكرة جديدة.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter className="gap-2">
                    <AlertDialogCancel>رجوع</AlertDialogCancel>
                    <AlertDialogAction
                      className="bg-destructive text-white hover:bg-destructive/90"
                      onClick={() => void cancelTicket()}
                      disabled={cancelling}
                    >
                      {cancelling ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                      نعم، إلغاء
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
          </div>
        )}
      </main>

      <footer className="mt-auto py-4 text-center text-xs text-muted-foreground no-print">
        <span>
          مدعوم بنظام <span className="font-bold text-emerald-700">Axentro</span>
        </span>
        <span className="sr-only">الحالة الحالية: {activeStep.label}</span>
      </footer>
    </div>
  )
}

function ArrowRightIcon() {
  return <ArrowRight className="h-4 w-4" />
}
