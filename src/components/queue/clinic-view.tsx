'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'
import { navigate } from '@/lib/navigation'
import { STATUS_LABELS, maskPhone, type QueueSnapshot, type QueueTicketView } from '@/lib/queue-types'
import { useQueueSocket } from '@/hooks/use-queue-socket'
import QRCode from 'qrcode'
import {
  Activity,
  BadgeCheck,
  BadgeX,
  CalendarClock,
  Copy,
  DoorOpen,
  Download,
  ExternalLink,
  EyeOff,
  Gem,
  KeyRound,
  Loader2,
  LogOut,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  ScanLine,
  Ticket as TicketIcon,
  Timer,
  Trash2,
  UserPlus,
  Users,
  Wifi,
  WifiOff,
  Zap,
} from 'lucide-react'

const STORAGE_KEY = 'dawry:clinic-tenant'

interface StoredTenant {
  id: string
  name: string
  code: string
}

interface Props {
  tenantId?: string
}

// ============================================================
// لوحة تحكم العيادة / المكتب الخدمي
// ============================================================
export default function ClinicView({ tenantId }: Props) {
  const [session, setSession] = useState<StoredTenant | null>(null)
  const [ready, setReady] = useState(false)
  const [loginCode, setLoginCode] = useState('')
  const [loggingIn, setLoggingIn] = useState(false)
  const { toast } = useToast()

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) setSession(JSON.parse(raw))
      else if (tenantId) {
        // دخول مباشر من رابط (demo)
        setSession({ id: tenantId, name: 'منشأتي', code: '' })
      }
    } catch {
      /* تجاهل */
    }
    setReady(true)
  }, [tenantId])

  const login = async () => {
    if (!loginCode.trim()) return
    setLoggingIn(true)
    try {
      const res = await fetch('/api/tenants/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: loginCode.trim() }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast({ title: 'فشل الدخول', description: data.error, variant: 'destructive' })
        return
      }
      const s: StoredTenant = { id: data.tenant.id, name: data.tenant.name, code: data.tenant.code }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(s))
      setSession(s)
    } finally {
      setLoggingIn(false)
    }
  }

  if (!ready) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  if (!session) {
    return (
      <div className="min-h-screen flex flex-col bg-gradient-to-b from-emerald-50/60 to-background">
        <main className="flex-1 flex items-center justify-center p-4">
          <Card className="w-full max-w-sm shadow-md">
            <CardHeader className="text-center space-y-2">
              <div className="mx-auto h-14 w-14 rounded-2xl bg-primary/10 flex items-center justify-center">
                <KeyRound className="h-7 w-7 text-primary" />
              </div>
              <CardTitle className="text-xl font-extrabold">دخول لوحة المنشأة</CardTitle>
              <p className="text-sm text-muted-foreground">
                أدخل كود منشأتك المسجل لدينا
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="tenant-code">كود المنشأة</Label>
                <Input
                  id="tenant-code"
                  dir="ltr"
                  className="text-center tracking-widest font-bold uppercase"
                  placeholder="NOOR2024"
                  value={loginCode}
                  onChange={(e) => setLoginCode(e.target.value.toUpperCase())}
                  onKeyDown={(e) => e.key === 'Enter' && void login()}
                />
                <p className="text-xs text-muted-foreground text-center">
                  للتجربة استخدم الكود التجريبي: <span className="font-bold text-emerald-700" dir="ltr">NOOR2024</span>
                </p>
              </div>
              <Button className="w-full h-11 font-bold" onClick={() => void login()} disabled={loggingIn}>
                {loggingIn ? <Loader2 className="h-4 w-4 animate-spin" /> : 'دخول'}
              </Button>
              <Button variant="ghost" className="w-full" onClick={() => navigate('?v=home')}>
                رجوع للرئيسية
              </Button>
            </CardContent>
          </Card>
        </main>
      </div>
    )
  }

  return <ClinicDashboard session={session} onLogout={() => {
    localStorage.removeItem(STORAGE_KEY)
    setSession(null)
  }} onSessionInvalid={() => {
    localStorage.removeItem(STORAGE_KEY)
    setSession(null)
  }} />
}

// ============================================================
// لوحة التحكم الفعلية
// ============================================================
function ClinicDashboard({
  session,
  onLogout,
  onSessionInvalid,
}: {
  session: StoredTenant
  onLogout: () => void
  onSessionInvalid: () => void
}) {
  const [snap, setSnap] = useState<QueueSnapshot | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)
  const [walkinOpen, setWalkinOpen] = useState(false)
  const { toast } = useToast()

  const fetchSnap = useCallback(async () => {
    try {
      const res = await fetch(`/api/queue?tenantId=${session.id}`, { cache: 'no-store' })
      if (res.ok) {
        const data: QueueSnapshot = await res.json()
        setSnap(data)
      } else if (res.status === 404) {
        // جلسة قديمة (المنشأة لم تعد موجودة) — نظف الجلسة وأعد تسجيل الدخول
        toast({ title: 'انتهت صلاحية الجلسة', description: 'سجل الدخول مرة أخرى' })
        onSessionInvalid()
      }
    } finally {
      setLoading(false)
    }
  }, [session.id, toast])

  useEffect(() => {
    void fetchSnap()
  }, [fetchSnap])

  // تحديث لحظي عبر سوكيت
  const connected = useQueueSocket([`tenant:${session.id}`], {
    'queue:snapshot': (data) => setSnap(data as QueueSnapshot),
  })

  const callNext = async (counterId: string, ticketId?: string) => {
    setBusy(`${counterId}:${ticketId ?? 'next'}`)
    try {
      const res = await fetch('/api/queue/call-next', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tenantId: session.id, counterId, ...(ticketId ? { ticketId } : {}) }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast({ title: 'تعذر الاستدعاء', description: data.error, variant: 'destructive' })
        return
      }
      if (data.called) {
        toast({ title: `تم استدعاء ${data.called.code}`, description: `نافذة: ${data.called.counterName ?? ''}` })
      } else {
        toast({ title: 'لا يوجد منتظرون حاليًا' })
      }
      await fetchSnap()
    } finally {
      setBusy(null)
    }
  }

  const ticketAction = async (ticket: QueueTicketView, action: string) => {
    setBusy(`${ticket.id}:${action}`)
    try {
      const res = await fetch(`/api/tickets/${ticket.id}/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast({ title: 'تعذر تنفيذ الإجراء', description: data.error, variant: 'destructive' })
        return
      }
      await fetchSnap()
    } finally {
      setBusy(null)
    }
  }

  const live = useMemo(
    () => [...(snap?.called ?? []), ...(snap?.serving ?? [])],
    [snap]
  )

  if (loading || !snap) {
    return (
      <div className="min-h-screen p-4 sm:p-6 space-y-4">
        <Skeleton className="h-14 w-full rounded-xl" />
        <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-64 rounded-xl" />
      </div>
    )
  }

  const expiryDays = snap.tenant.planExpiresAt
    ? Math.max(0, Math.ceil((new Date(snap.tenant.planExpiresAt).getTime() - Date.now()) / 86400000))
    : 0

  return (
    <div className="min-h-screen flex flex-col bg-muted/40">
      {/* رأس اللوحة */}
      <header className="bg-white border-b sticky top-0 z-20 no-print">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
              <Activity className="h-5 w-5 text-primary" />
            </div>
            <div className="min-w-0">
              <p className="font-extrabold text-sm truncate">{snap.tenant.name}</p>
              <p className="text-[11px] text-muted-foreground flex items-center gap-1.5">
                <span className={`inline-flex items-center gap-1 ${connected ? 'text-emerald-600' : 'text-amber-600'}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${connected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
                  {connected ? 'لحظي' : 'إعادة اتصال'}
                </span>
                • باقة {snap.tenant.plan} • متبقي {expiryDays} يوم
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              variant="outline"
              size="sm"
              className="hidden sm:inline-flex"
              onClick={() => navigate(`?v=display&t=${session.id}`)}
            >
              <ExternalLink className="h-4 w-4" />
              شاشة الانتظار
            </Button>
            <Button variant="ghost" size="icon" onClick={onLogout} aria-label="خروج">
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-5 space-y-5">
        <Tabs defaultValue="queue" dir="rtl">
          <TabsList className="w-full justify-start overflow-x-auto nice-scroll h-auto p-1 bg-white no-print">
            <TabsTrigger value="queue" className="gap-1.5">
              <TicketIcon className="h-4 w-4" /> الطابور الحي
            </TabsTrigger>
            <TabsTrigger value="services" className="gap-1.5">
              <Zap className="h-4 w-4" /> الخدمات
            </TabsTrigger>
            <TabsTrigger value="counters" className="gap-1.5">
              <DoorOpen className="h-4 w-4" /> النوافذ
            </TabsTrigger>
            <TabsTrigger value="qr" className="gap-1.5">
              <QrCode className="h-4 w-4" /> أكواد QR
            </TabsTrigger>
            <TabsTrigger value="sub" className="gap-1.5">
              <Gem className="h-4 w-4" /> الاشتراك
            </TabsTrigger>
          </TabsList>

          {/* ============ الطابور الحي ============ */}
          <TabsContent value="queue" className="space-y-4 mt-4">
            {/* إحصائيات فعلية */}
            <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
              <StatCard icon={Users} label="منتظرين الآن" value={String(snap.stats.waitingCount)} tone="amber" />
              <StatCard icon={BadgeCheck} label="تمت خدمتهم اليوم" value={String(snap.stats.servedToday)} tone="emerald" />
              <StatCard
                icon={Timer}
                label="متوسط الانتظار الفعلي"
                value={snap.stats.avgWaitMinutes !== null ? `${snap.stats.avgWaitMinutes} د` : '—'}
                tone="teal"
              />
              <StatCard
                icon={Activity}
                label="متوسط زمن الخدمة"
                value={snap.stats.avgServiceMinutes !== null ? `${snap.stats.avgServiceMinutes} د` : '—'}
                tone="slate"
              />
            </div>

            {/* النوافذ + الاستدعاء */}
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {snap.counters.map((c) => (
                <Card key={c.id} className="shadow-sm">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-bold flex items-center justify-between">
                      {c.name}
                      {c.serviceName && (
                        <Badge variant="outline" className="text-[10px]">
                          {c.serviceName}
                        </Badge>
                      )}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {c.currentTicket && ['called', 'serving'].includes(c.currentTicket.status) ? (
                      <div className="rounded-xl bg-emerald-50 border border-emerald-100 p-3 text-center">
                        <p className="text-xs text-emerald-700">الرقم الحالي</p>
                        <p className="text-3xl font-black tnum text-emerald-700">{c.currentTicket.code}</p>
                        <p className="text-xs text-emerald-600 mt-1">
                          {STATUS_LABELS[c.currentTicket.status]} • {c.currentTicket.customerName}
                        </p>
                      </div>
                    ) : (
                      <div className="rounded-xl bg-muted/60 p-3 text-center">
                        <p className="text-3xl font-black text-muted-foreground/40 tnum">—</p>
                        <p className="text-xs text-muted-foreground mt-1">لا يوجد استدعاء</p>
                      </div>
                    )}
                    <div className="grid grid-cols-3 gap-2">
                      <Button
                        className="col-span-1 font-bold"
                        onClick={() => void callNext(c.id)}
                        disabled={busy !== null}
                      >
                        {busy === `${c.id}:next` ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <>
                            <DoorOpen className="h-4 w-4" />
                            التالي
                          </>
                        )}
                      </Button>
                      {c.currentTicket && c.currentTicket.status === 'called' && (
                        <Button
                          variant="secondary"
                          onClick={() => void ticketAction(c.currentTicket!, 'start')}
                          disabled={busy !== null}
                        >
                          <Zap className="h-4 w-4" /> بدء
                        </Button>
                      )}
                      {c.currentTicket && ['called', 'serving'].includes(c.currentTicket.status) && (
                        <Button
                          variant="outline"
                          onClick={() => void ticketAction(c.currentTicket!, 'finish')}
                          disabled={busy !== null}
                        >
                          <BadgeCheck className="h-4 w-4" /> إنهاء
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
              {snap.counters.length === 0 && (
                <Card className="md:col-span-2 lg:col-span-3">
                  <CardContent className="py-8 text-center text-sm text-muted-foreground">
                    أضف نافذة خدمة أولًا من تبويب "النوافذ"
                  </CardContent>
                </Card>
              )}
            </div>

            {/* قائمة الانتظار */}
            <Card className="shadow-sm">
              <CardHeader className="pb-3 flex-row items-center justify-between">
                <CardTitle className="text-base font-bold flex items-center gap-2">
                  <Users className="h-4 w-4 text-primary" />
                  قائمة الانتظار الحية
                  <Badge variant="secondary" className="tnum">{snap.stats.waitingCount}</Badge>
                </CardTitle>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => void fetchSnap()} disabled={busy !== null}>
                    <RefreshCw className="h-4 w-4" /> تحديث
                  </Button>
                  <Dialog open={walkinOpen} onOpenChange={setWalkinOpen}>
                    <DialogTrigger asChild>
                      <Button size="sm">
                        <UserPlus className="h-4 w-4" /> تذكرة حاضري
                      </Button>
                    </DialogTrigger>
                    <WalkinDialog
                      tenantId={session.id}
                      services={snap.services.filter((s) => s.active)}
                      onDone={() => {
                        setWalkinOpen(false)
                        void fetchSnap()
                      }}
                    />
                  </Dialog>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                {snap.waiting.length === 0 ? (
                  <p className="py-10 text-center text-sm text-muted-foreground">
                    لا يوجد منتظرون حاليًا — الطابور هادي تمامًا
                  </p>
                ) : (
                  <div className="max-h-96 overflow-y-auto nice-scroll">
                    <table className="w-full text-sm">
                      <thead className="bg-muted/60 text-xs text-muted-foreground sticky top-0">
                        <tr>
                          <th className="px-3 py-2.5 text-right font-semibold">التذكرة</th>
                          <th className="px-3 py-2.5 text-right font-semibold">العميل</th>
                          <th className="px-3 py-2.5 text-right font-semibold hidden md:table-cell">الخدمة</th>
                          <th className="px-3 py-2.5 text-right font-semibold">الانتظار</th>
                          <th className="px-3 py-2.5 text-right font-semibold hidden sm:table-cell">المتوقع</th>
                          <th className="px-3 py-2.5 text-right font-semibold">استدعاء لنافذة</th>
                        </tr>
                      </thead>
                      <tbody>
                        {snap.waiting.map((t) => (
                          <tr key={t.id} className="border-t hover:bg-muted/40 transition-colors">
                            <td className="px-3 py-2.5 font-black tnum text-primary">{t.code}</td>
                            <td className="px-3 py-2.5">
                              <p className="font-semibold">{t.customerName}</p>
                              <p className="text-xs text-muted-foreground tnum" dir="ltr">
                                {maskPhone(t.customerPhone)}
                              </p>
                            </td>
                            <td className="px-3 py-2.5 hidden md:table-cell text-muted-foreground">
                              {t.serviceName}
                            </td>
                            <td className="px-3 py-2.5 tnum text-muted-foreground">
                              {Math.max(0, Math.floor((Date.now() - new Date(t.createdAt).getTime()) / 60000))} د
                            </td>
                            <td className="px-3 py-2.5 hidden sm:table-cell">
                              {t.estimatedAt
                                ? new Date(t.estimatedAt).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })
                                : '—'}
                            </td>
                            <td className="px-3 py-2.5">
                              <div className="flex flex-wrap gap-1.5">
                                {snap.counters.map((c) => (
                                  <Button
                                    key={c.id}
                                    variant="outline"
                                    size="sm"
                                    className="h-7 px-2 text-xs"
                                    disabled={busy !== null}
                                    onClick={() => void callNext(c.id, t.id)}
                                  >
                                    {busy === `${c.id}:${t.id}` ? (
                                      <Loader2 className="h-3 w-3 animate-spin" />
                                    ) : (
                                      c.name
                                    )}
                                  </Button>
                                ))}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* آخر ما تمت خدمته */}
            <Card className="shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-bold text-muted-foreground">آخر ما تمت خدمته</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {snap.recentDone.length === 0 ? (
                  <p className="text-sm text-muted-foreground">لا يوجد بعد</p>
                ) : (
                  snap.recentDone.map((t) => (
                    <Badge key={t.id} variant="outline" className="tnum gap-1.5 py-1">
                      {t.code}
                      <span className="text-muted-foreground font-normal">
                        {t.finishedAt
                          ? new Date(t.finishedAt).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })
                          : ''}
                      </span>
                    </Badge>
                  ))
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* ============ الخدمات ============ */}
          <TabsContent value="services" className="mt-4">
            <ServicesPanel tenantId={session.id} services={snap.services} onChange={() => void fetchSnap()} />
          </TabsContent>

          {/* ============ النوافذ ============ */}
          <TabsContent value="counters" className="mt-4">
            <CountersPanel
              tenantId={session.id}
              counters={snap.counters}
              services={snap.services}
              onChange={() => void fetchSnap()}
            />
          </TabsContent>

          {/* ============ أكواد QR ============ */}
          <TabsContent value="qr" className="mt-4">
            <QrPanel tenantId={session.id} tenantName={snap.tenant.name} services={snap.services.filter((s) => s.active)} />
          </TabsContent>

          {/* ============ الاشتراك ============ */}
          <TabsContent value="sub" className="mt-4">
            <SubscriptionPanel
              snap={snap}
              expiryDays={expiryDays}
              onRedeemed={() => void fetchSnap()}
            />
          </TabsContent>
        </Tabs>
      </main>

      <footer className="mt-auto py-4 text-center text-xs text-muted-foreground no-print">
        نظام <span className="font-bold text-emerald-700">Axentro</span> — لوحة تحكم المنشأة
      </footer>
    </div>
  )
}

// ============================================================
// بطاقة إحصائية
// ============================================================
function StatCard({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: React.ElementType
  label: string
  value: string
  tone: 'amber' | 'emerald' | 'teal' | 'slate'
}) {
  const tones: Record<string, string> = {
    amber: 'bg-amber-50 text-amber-700 border-amber-100',
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-100',
    teal: 'bg-teal-50 text-teal-700 border-teal-100',
    slate: 'bg-slate-50 text-slate-700 border-slate-100',
  }
  return (
    <Card className={`shadow-sm border ${tones[tone]}`}>
      <CardContent className="p-4 flex items-center gap-3">
        <Icon className="h-8 w-8 opacity-80 shrink-0" />
        <div className="min-w-0">
          <p className="text-xs opacity-80 truncate">{label}</p>
          <p className="text-2xl font-black tnum">{value}</p>
        </div>
      </CardContent>
    </Card>
  )
}

// ============================================================
// تذكرة حاضري (من الاستقبال)
// ============================================================
function WalkinDialog({
  tenantId,
  services,
  onDone,
}: {
  tenantId: string
  services: QueueSnapshot['services']
  onDone: () => void
}) {
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [serviceId, setServiceId] = useState('')
  const [busy, setBusy] = useState(false)
  const { toast } = useToast()

  const submit = async () => {
    if (!serviceId || !name.trim()) {
      toast({ title: 'أكمل البيانات', variant: 'destructive' })
      return
    }
    setBusy(true)
    try {
      const res = await fetch('/api/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId,
          serviceId,
          customerName: name.trim(),
          customerPhone: phone.trim() || '01000000000',
          source: 'reception',
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast({ title: 'تعذر الإصدار', description: data.error, variant: 'destructive' })
        return
      }
      toast({ title: `تم إصدار التذكرة ${data.ticket.code}` })
      onDone()
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <DialogHeader className="text-right">
        <DialogTitle>إصدار تذكرة لحاضري</DialogTitle>
        <DialogDescription>لعميل وصل بدون مسح QR</DialogDescription>
      </DialogHeader>
      <div className="space-y-3 py-2">
        <div className="space-y-1.5">
          <Label>الخدمة</Label>
          <Select value={serviceId} onValueChange={setServiceId} dir="rtl">
            <SelectTrigger>
              <SelectValue placeholder="اختر الخدمة" />
            </SelectTrigger>
            <SelectContent>
              {services.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name} (~{s.effectiveAvgMinutes} د)
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>الاسم</Label>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="اسم العميل" />
        </div>
        <div className="space-y-1.5">
          <Label>رقم الموبايل (اختياري)</Label>
          <Input dir="ltr" className="text-left" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="01xxxxxxxxx" />
        </div>
      </div>
      <DialogFooter className="gap-2">
        <Button onClick={() => void submit()} disabled={busy} className="font-bold">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'إصدار التذكرة'}
        </Button>
      </DialogFooter>
    </>
  )
}

// ============================================================
// إدارة الخدمات
// ============================================================
function ServicesPanel({
  tenantId,
  services,
  onChange,
}: {
  tenantId: string
  services: QueueSnapshot['services']
  onChange: () => void
}) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [prefix, setPrefix] = useState('')
  const [avg, setAvg] = useState('10')
  const [busy, setBusy] = useState(false)
  const { toast } = useToast()

  const add = async () => {
    if (!name.trim()) return
    setBusy(true)
    try {
      const res = await fetch('/api/services', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tenantId, name: name.trim(), prefix: prefix.trim() || 'A', avgMinutes: Number(avg) || 10 }),
      })
      if (!res.ok) {
        const d = await res.json().catch(() => ({}))
        toast({ title: 'تعذر الإضافة', description: d.error, variant: 'destructive' })
        return
      }
      toast({ title: 'تمت إضافة الخدمة' })
      setName('')
      setPrefix('')
      setAvg('10')
      setOpen(false)
      onChange()
    } finally {
      setBusy(false)
    }
  }

  const update = async (id: string, data: Record<string, unknown>) => {
    await fetch(`/api/services/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
    onChange()
  }

  const remove = async (id: string) => {
    await fetch(`/api/services/${id}`, { method: 'DELETE' })
    toast({ title: 'تم حذف الخدمة' })
    onChange()
  }

  return (
    <Card className="shadow-sm">
      <CardHeader className="flex-row items-center justify-between pb-3">
        <CardTitle className="text-base font-bold">خدماتك وأوقاتها المتوسطة</CardTitle>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm">
              <Plus className="h-4 w-4" /> خدمة جديدة
            </Button>
          </DialogTrigger>
          <DialogContent dir="rtl" className="sm:max-w-md">
            <DialogHeader className="text-right">
              <DialogTitle>إضافة خدمة</DialogTitle>
              <DialogDescription>حدد متوسط الزمن لتكون حسابات الانتظار دقيقة</DialogDescription>
            </DialogHeader>
            <div className="space-y-3 py-1">
              <div className="space-y-1.5">
                <Label>اسم الخدمة</Label>
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="استشارة عامة" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>بادئة التذاكر</Label>
                  <Input dir="ltr" className="text-left uppercase" maxLength={2} value={prefix} onChange={(e) => setPrefix(e.target.value)} placeholder="A" />
                </div>
                <div className="space-y-1.5">
                  <Label>متوسط الدقائق</Label>
                  <Input type="number" min={1} max={240} value={avg} onChange={(e) => setAvg(e.target.value)} />
                </div>
              </div>
            </div>
            <DialogFooter className="gap-2">
              <Button onClick={() => void add()} disabled={busy || !name.trim()} className="font-bold">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'إضافة'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardHeader>
      <CardContent className="space-y-3">
        {services.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">لا توجد خدمات بعد — أضف أول خدمة</p>
        ) : (
          services.map((s) => (
            <div key={s.id} className="flex items-center gap-3 flex-wrap rounded-xl border p-3.5">
              <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center font-black text-primary tnum shrink-0" dir="ltr">
                {s.prefix}
              </div>
              <div className="flex-1 min-w-36">
                <p className="font-bold">{s.name}</p>
                <p className="text-xs text-muted-foreground">
                  فعلي الآن: ~{s.effectiveAvgMinutes} د/عميل • مضبوط إداريًا: {s.avgMinutes} د
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  min={1}
                  max={240}
                  defaultValue={s.avgMinutes}
                  className="w-20 h-8 text-center tnum"
                  aria-label={`متوسط ${s.name}`}
                  onBlur={(e) => {
                    const v = Number(e.target.value)
                    if (v >= 1 && v <= 240 && v !== s.avgMinutes) void update(s.id, { avgMinutes: v })
                  }}
                />
                <span className="text-xs text-muted-foreground">دقيقة</span>
                <Switch
                  checked={s.active}
                  onCheckedChange={(v) => void update(s.id, { active: v })}
                  aria-label={`تفعيل ${s.name}`}
                />
                <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => void remove(s.id)} aria-label="حذف">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))
        )}
        <Separator />
        <p className="text-xs text-muted-foreground flex items-center gap-1.5">
          <ScanLine className="h-3.5 w-3.5" />
          النظام يحسب المتوسط الفعلي تلقائيًا من حركة عملائك الحقيقية (آخر 20 تذكرة) ويخلطه مع القيمة الإدارية
        </p>
      </CardContent>
    </Card>
  )
}

// ============================================================
// إدارة النوافذ
// ============================================================
function CountersPanel({
  tenantId,
  counters,
  services,
  onChange,
}: {
  tenantId: string
  counters: QueueSnapshot['counters']
  services: QueueSnapshot['services']
  onChange: () => void
}) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [serviceId, setServiceId] = useState<string>('all')
  const [busy, setBusy] = useState(false)
  const { toast } = useToast()

  const add = async () => {
    if (!name.trim()) return
    setBusy(true)
    try {
      const res = await fetch('/api/counters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId,
          name: name.trim(),
          ...(serviceId !== 'all' ? { serviceId } : {}),
        }),
      })
      if (!res.ok) {
        const d = await res.json().catch(() => ({}))
        toast({ title: 'تعذر الإضافة', description: d.error, variant: 'destructive' })
        return
      }
      toast({ title: 'تمت إضافة النافذة' })
      setName('')
      setServiceId('all')
      setOpen(false)
      onChange()
    } finally {
      setBusy(false)
    }
  }

  const remove = async (id: string) => {
    await fetch(`/api/counters/${id}`, { method: 'DELETE' })
    toast({ title: 'تم حذف النافذة' })
    onChange()
  }

  return (
    <Card className="shadow-sm">
      <CardHeader className="flex-row items-center justify-between pb-3">
        <CardTitle className="text-base font-bold">نوافذ الخدمة / غرف الكشف</CardTitle>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm">
              <Plus className="h-4 w-4" /> نافذة جديدة
            </Button>
          </DialogTrigger>
          <DialogContent dir="rtl" className="sm:max-w-md">
            <DialogHeader className="text-right">
              <DialogTitle>إضافة نافذة</DialogTitle>
              <DialogDescription>كل نافذة تستدعي التذاكر وتعرض شاشة الانتظار</DialogDescription>
            </DialogHeader>
            <div className="space-y-3 py-1">
              <div className="space-y-1.5">
                <Label>اسم النافذة</Label>
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="غرفة كشف 2" />
              </div>
              <div className="space-y-1.5">
                <Label>الخدمة (اختياري)</Label>
                <Select value={serviceId} onValueChange={setServiceId} dir="rtl">
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">عامة — كل الخدمات</SelectItem>
                    {services.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter className="gap-2">
              <Button onClick={() => void add()} disabled={busy || !name.trim()} className="font-bold">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'إضافة'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardHeader>
      <CardContent className="space-y-2.5">
        {counters.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">لا توجد نوافذ بعد</p>
        ) : (
          counters.map((c) => (
            <div key={c.id} className="flex items-center gap-3 rounded-xl border p-3.5">
              <DoorOpen className="h-5 w-5 text-primary shrink-0" />
              <div className="flex-1">
                <p className="font-bold">{c.name}</p>
                <p className="text-xs text-muted-foreground">
                  {c.serviceName ? `مخصصة لـ ${c.serviceName}` : 'عامة — كل الخدمات'}
                </p>
              </div>
              <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => void remove(c.id)} aria-label="حذف">
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  )
}

// ============================================================
// أكواد QR
// ============================================================
function QrPanel({
  tenantId,
  tenantName,
  services,
}: {
  tenantId: string
  tenantName: string
  services: QueueSnapshot['services']
}) {
  const [codes, setCodes] = useState<Record<string, string>>({})

  useEffect(() => {
    const origin = window.location.origin
    const generate = async () => {
      const entries: Array<[string, string]> = []
      entries.push([
        'all',
        await QRCode.toDataURL(`${origin}/?v=join&t=${tenantId}`, { width: 400, margin: 1 }),
      ])
      for (const s of services) {
        entries.push([
          s.id,
          await QRCode.toDataURL(`${origin}/?v=join&t=${tenantId}&s=${s.id}`, { width: 400, margin: 1 }),
        ])
      }
      setCodes(Object.fromEntries(entries))
    }
    void generate()
  }, [tenantId, services])

  const download = (id: string, label: string) => {
    const url = codes[id]
    if (!url) return
    const a = document.createElement('a')
    a.href = url
    a.download = `qr-${label}.png`
    a.click()
  }

  return (
    <div className="space-y-4">
      <Card className="shadow-sm no-print">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-bold flex items-center gap-2">
            <QrCode className="h-5 w-5 text-primary" />
            أكواد الحجز السريع
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            اطبع الكود وعلّقه عند مدخل المكان — يمسحه العميل ويحجز فورًا بدون تطبيق
          </p>
        </CardHeader>
      </Card>

      <div className="print-area grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {/* QR عام */}
        <Card className="shadow-sm text-center">
          <CardContent className="p-5 space-y-3">
            <Badge>عام — كل الخدمات</Badge>
            {codes['all'] ? (
              <img src={codes['all']} alt={`QR حجز عام ${tenantName}`} className="mx-auto rounded-xl border p-1.5 w-44 h-44" />
            ) : (
              <Skeleton className="h-44 w-44 mx-auto" />
            )}
            <p className="font-bold">{tenantName}</p>
            <p className="text-xs text-muted-foreground">امسح الكود واحجز دورك من موبايلك</p>
            <div className="flex gap-2 justify-center no-print">
              <Button variant="outline" size="sm" onClick={() => download('all', 'all')}>
                <Download className="h-4 w-4" /> PNG
              </Button>
              <Button variant="outline" size="sm" onClick={() => window.print()}>
                <Printer className="h-4 w-4" /> طباعة
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* QR لكل خدمة */}
        {services.map((s) => (
          <Card key={s.id} className="shadow-sm text-center">
            <CardContent className="p-5 space-y-3">
              <Badge variant="secondary">{s.name}</Badge>
              {codes[s.id] ? (
                <img src={codes[s.id]} alt={`QR خدمة ${s.name}`} className="mx-auto rounded-xl border p-1.5 w-44 h-44" />
              ) : (
                <Skeleton className="h-44 w-44 mx-auto" />
              )}
              <p className="font-bold">{tenantName}</p>
              <p className="text-xs text-muted-foreground">
                حجز مباشر لخدمة {s.name} (~{s.effectiveAvgMinutes} د)
              </p>
              <div className="flex gap-2 justify-center no-print">
                <Button variant="outline" size="sm" onClick={() => download(s.id, s.name)}>
                  <Download className="h-4 w-4" /> PNG
                </Button>
                <Button variant="outline" size="sm" onClick={() => window.print()}>
                  <Printer className="h-4 w-4" /> طباعة
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}

// ============================================================
// الاشتراك
// ============================================================
function SubscriptionPanel({
  snap,
  expiryDays,
  onRedeemed,
}: {
  snap: QueueSnapshot
  expiryDays: number
  onRedeemed: () => void
}) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const { toast } = useToast()

  const redeem = async () => {
    if (!code.trim()) return
    setBusy(true)
    try {
      const res = await fetch('/api/license/redeem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: code.trim(), tenantId: snap.tenant.id }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast({ title: 'تعذر التفعيل', description: data.error, variant: 'destructive' })
        return
      }
      toast({
        title: 'تم تفعيل الاشتراك بنجاح',
        description: `الباقة الجديدة سارية حتى ${new Date(data.planExpiresAt).toLocaleDateString('ar-EG')}`,
      })
      setCode('')
      onRedeemed()
    } finally {
      setBusy(false)
    }
  }

  const expiringSoon = expiryDays <= 7

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card className="shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-bold flex items-center gap-2">
            <Gem className="h-5 w-5 text-primary" />
            حالة الاشتراك
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between rounded-xl border p-4">
            <div>
              <p className="text-xs text-muted-foreground">الباقة الحالية</p>
              <p className="text-xl font-black capitalize">{snap.tenant.plan}</p>
            </div>
            <Badge variant={expiringSoon ? 'destructive' : 'default'} className="gap-1.5">
              {expiringSoon ? <BadgeX className="h-3.5 w-3.5" /> : <BadgeCheck className="h-3.5 w-3.5" />}
              متبقي {expiryDays} يوم
            </Badge>
          </div>
          {snap.tenant.planExpiresAt && (
            <p className="text-sm text-muted-foreground flex items-center gap-1.5">
              <CalendarClock className="h-4 w-4" />
              ساري حتى {new Date(snap.tenant.planExpiresAt).toLocaleDateString('ar-EG', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
            </p>
          )}
          {expiringSoon && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-800">
              اشتراكك يقترب من الانتهاء — فعّل كودًا جديدًا لضمان استمرار الحجز الفوري لعملائك
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-bold flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-primary" />
            تفعيل كود اشتراك
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1.5">
            <Label>كود التفعيل</Label>
            <Input
              dir="ltr"
              className="text-left tracking-widest font-bold uppercase"
              placeholder="AXQ-XXXX-XXXX"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
            />
          </div>
          <Button className="w-full font-bold" onClick={() => void redeem()} disabled={busy || !code.trim()}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'تفعيل / تمديد الاشتراك'}
          </Button>
          <p className="text-xs text-muted-foreground">
            الأكواد تُشترى من فريق Axentro — كل كود يعمل مرة واحدة فقط ويضيف مدته تلقائيًا فوق المتبقي
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
