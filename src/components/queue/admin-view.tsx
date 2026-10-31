'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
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
import { Slider } from '@/components/ui/slider'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useToast } from '@/hooks/use-toast'
import { navigate } from '@/lib/navigation'
import { PLANS } from '@/lib/config'
import {
  BadgeCheck,
  Building2,
  Calculator,
  CalendarClock,
  Copy,
  Crown,
  KeyRound,
  Loader2,
  LogOut,
  Plus,
  ShieldCheck,
  Ticket,
  TrendingUp,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react'

const ADMIN_KEY = 'dawry:admin-session'
const TREND_MAX = 14 // أقصى منشآت للتنبؤ في الحاسبة

interface AdminStats {
  tenantsTotal: number
  tenantsActive: number
  expired: number
  ticketsToday: number
  ticketsThisMonth: number
  ticketsTotal: number
  avgWaitMinutes: number | null
  planCounts: Record<string, number>
  monthlyRecurringRevenueEGP: number
  trend: Array<{ date: string; count: number }>
  codesTotal: number
  codesUsed: number
  codesAvailable: number
}

interface TenantRow {
  id: string
  name: string
  code: string
  category: string
  phone: string | null
  status: string
  plan: string
  planExpiresAt: string | null
  active: boolean
  servicesCount: number
  ticketsTotal: number
  ticketsThisMonth: number
  createdAt: string
}

interface LicenseRow {
  id: string
  code: string
  plan: string
  planName: string
  days: number
  note: string | null
  used: boolean
  usedAt: string | null
  usedByTenant: string | null
  createdAt: string
}

export default function AdminView() {
  const [authed, setAuthed] = useState(false)
  const [ready, setReady] = useState(false)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const { toast } = useToast()

  useEffect(() => {
    try {
      setAuthed(localStorage.getItem(ADMIN_KEY) === 'ok')
    } catch {
      /* تجاهل */
    }
    setReady(true)
  }, [])

  const login = async () => {
    setBusy(true)
    try {
      const res = await fetch(`/api/admin/stats?adminCode=${encodeURIComponent(code.trim())}`)
      if (!res.ok) {
        const d = await res.json().catch(() => ({}))
        toast({ title: 'دخول مرفوض', description: d.error ?? 'كود غير صحيح', variant: 'destructive' })
        return
      }
      localStorage.setItem(ADMIN_KEY, 'ok')
      setAuthed(true)
    } finally {
      setBusy(false)
    }
  }

  if (!ready) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  if (!authed) {
    return (
      <div className="min-h-screen flex flex-col bg-slate-950">
        <main className="flex-1 flex items-center justify-center p-4">
          <Card className="w-full max-w-sm shadow-xl bg-slate-900 border-slate-800 text-slate-100">
            <CardHeader className="text-center space-y-2">
              <div className="mx-auto h-14 w-14 rounded-2xl bg-emerald-500/15 flex items-center justify-center">
                <ShieldCheck className="h-7 w-7 text-emerald-400" />
              </div>
              <CardTitle className="text-xl font-extrabold">لوحة منصة Axentro</CardTitle>
              <p className="text-sm text-slate-400">للمالك / الأدمن فقط</p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="admin-code" className="text-slate-300">
                  كود الأدمن
                </Label>
                <Input
                  id="admin-code"
                  type="password"
                  dir="ltr"
                  className="text-center tracking-widest bg-slate-800 border-slate-700 text-slate-100"
                  placeholder="••••"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && void login()}
                />
                <p className="text-xs text-slate-500 text-center">
                  الكود التجريبي: <span className="font-bold text-emerald-400" dir="ltr">8888</span>
                </p>
              </div>
              <Button className="w-full h-11 font-bold" onClick={() => void login()} disabled={busy}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'دخول'}
              </Button>
              <Button
                variant="ghost"
                className="w-full text-slate-400"
                onClick={() => navigate('?v=home')}
              >
                رجوع للرئيسية
              </Button>
            </CardContent>
          </Card>
        </main>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="h-9 w-9 rounded-xl bg-emerald-500/15 flex items-center justify-center">
              <Crown className="h-5 w-5 text-emerald-400" />
            </div>
            <div>
              <p className="font-extrabold text-sm">لوحة منصة Axentro</p>
              <p className="text-[11px] text-slate-500">إدارة الاشتراكات والمنشآت والإيرادات</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              variant="ghost"
              size="sm"
              className="text-slate-400"
              onClick={() => navigate('?v=home')}
            >
              الرئيسية
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="خروج"
              onClick={() => {
                localStorage.removeItem(ADMIN_KEY)
                setAuthed(false)
              }}
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-5">
        <Tabs defaultValue="overview" dir="rtl">
          <TabsList className="bg-slate-900 border border-slate-800 w-full justify-start overflow-x-auto nice-scroll h-auto p-1">
            <TabsTrigger value="overview" className="gap-1.5 data-[state=active]:text-slate-900">
              <TrendingUp className="h-4 w-4" /> نظرة عامة
            </TabsTrigger>
            <TabsTrigger value="tenants" className="gap-1.5 data-[state=active]:text-slate-900">
              <Building2 className="h-4 w-4" /> المنشآت
            </TabsTrigger>
            <TabsTrigger value="codes" className="gap-1.5 data-[state=active]:text-slate-900">
              <KeyRound className="h-4 w-4" /> أكواد الاشتراك
            </TabsTrigger>
            <TabsTrigger value="pricing" className="gap-1.5 data-[state=active]:text-slate-900">
              <Calculator className="h-4 w-4" /> حاسبة الأسعار
            </TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="mt-4">
            <OverviewTab />
          </TabsContent>
          <TabsContent value="tenants" className="mt-4">
            <TenantsTab />
          </TabsContent>
          <TabsContent value="codes" className="mt-4">
            <CodesTab />
          </TabsContent>
          <TabsContent value="pricing" className="mt-4">
            <PricingTab />
          </TabsContent>
        </Tabs>
      </main>

      <footer className="mt-auto py-4 text-center text-xs text-slate-600">
        نظام Axentro — لوحة مالك المنصة
      </footer>
    </div>
  )
}

// ============================================================
// تبويب النظرة العامة
// ============================================================
function OverviewTab() {
  const [stats, setStats] = useState<AdminStats | null>(null)
  const { toast } = useToast()

  const load = useCallback(async () => {
    const adminCode = localStorage.getItem('dawry:admin-code') ?? '8888'
    try {
      const res = await fetch(`/api/admin/stats?adminCode=${encodeURIComponent(adminCode)}`, {
        cache: 'no-store',
      })
      if (res.ok) {
        const data: AdminStats = await res.json()
        setStats(data)
      } else {
        // جرّب الكود الافتراضي
        const res2 = await fetch('/api/admin/stats?adminCode=8888', { cache: 'no-store' })
        if (res2.ok) {
          const data2: AdminStats = await res2.json()
          setStats(data2)
        } else {
          toast({ title: 'تعذر تحميل الإحصائيات', variant: 'destructive' })
        }
      }
    } catch {
      toast({ title: 'خطأ في الاتصال', variant: 'destructive' })
    }
  }, [toast])

  useEffect(() => {
    const id = window.setTimeout(() => {
      void load()
    }, 0)
    return () => window.clearTimeout(id)
  }, [load])

  if (!stats) {
    return (
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        {[...Array(4)].map((_, i) => (
          <Skeleton key={i} className="h-24 rounded-xl bg-slate-900" />
        ))}
      </div>
    )
  }

  const maxTrend = Math.max(1, ...stats.trend.map((t) => t.count))

  return (
    <div className="space-y-5">
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <DarkStat icon={Building2} label="منشآت نشطة" value={String(stats.tenantsActive)} sub={`من ${stats.tenantsTotal}`} />
        <DarkStat icon={Ticket} label="تذاكر اليوم" value={String(stats.ticketsToday)} sub={`الشهر: ${stats.ticketsThisMonth}`} />
        <DarkStat icon={Wallet} label="الإيراد الشهري المتوقع" value={`${stats.monthlyRecurringRevenueEGP.toLocaleString('ar-EG')} ج`} sub="MRR من الاشتراكات" />
        <DarkStat icon={KeyRound} label="أكواد متاحة للبيع" value={String(stats.codesAvailable)} sub={`مُستخدم: ${stats.codesUsed}`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="bg-slate-900 border-slate-800 lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-bold text-slate-200 flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-emerald-400" />
              حركة التذاكر آخر 7 أيام
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-end gap-2 h-40" dir="ltr">
              {stats.trend.map((t) => (
                <div key={t.date} className="flex-1 flex flex-col items-center gap-1.5">
                  <span className="text-xs text-slate-400 tnum">{t.count}</span>
                  <div
                    className="w-full rounded-t-lg bg-gradient-to-t from-emerald-600 to-emerald-400 min-h-1"
                    style={{ height: `${Math.max(4, (t.count / maxTrend) * 100)}%` }}
                  />
                  <span className="text-[10px] text-slate-500 tnum">{t.date}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-bold text-slate-200">مؤشرات الجودة</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex justify-between items-center">
              <span className="text-slate-400">متوسط الانتظار الفعلي اليوم</span>
              <Badge variant="secondary" className="tnum">
                {stats.avgWaitMinutes !== null ? `${stats.avgWaitMinutes} د` : '—'}
              </Badge>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-400">إجمالي التذاكر عبر المنصة</span>
              <Badge variant="secondary" className="tnum">
                {stats.ticketsTotal.toLocaleString('ar-EG')}
              </Badge>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-400">اشتراكات منتهية</span>
              <Badge variant="secondary" className="tnum">
                {stats.expired}
              </Badge>
            </div>
            <div className="flex justify-between items-center gap-2 flex-wrap">
              <span className="text-slate-400">توزيع الباقات</span>
              <div className="flex gap-1.5">
                {PLANS.map((p) => (
                  <Badge key={p.id} variant="outline" className="border-slate-700 text-slate-300 tnum">
                    {p.name}: {stats.planCounts[p.id] ?? 0}
                  </Badge>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function DarkStat({
  icon: Icon,
  label,
  value,
  sub,
}: {
  icon: React.ElementType
  label: string
  value: string
  sub: string
}) {
  return (
    <Card className="bg-slate-900 border-slate-800">
      <CardContent className="p-4 flex items-center gap-3">
        <div className="h-10 w-10 rounded-xl bg-emerald-500/15 flex items-center justify-center shrink-0">
          <Icon className="h-5 w-5 text-emerald-400" />
        </div>
        <div className="min-w-0">
          <p className="text-xs text-slate-400 truncate">{label}</p>
          <p className="text-xl font-black tnum">{value}</p>
          <p className="text-[10px] text-slate-500 truncate">{sub}</p>
        </div>
      </CardContent>
    </Card>
  )
}

// ============================================================
// تبويب المنشآت
// ============================================================
function TenantsTab() {
  const [rows, setRows] = useState<TenantRow[] | null>(null)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [extend, setExtend] = useState<TenantRow | null>(null)
  const [extendDays, setExtendDays] = useState('30')
  const { toast } = useToast()

  const ADMIN = '8888'

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/tenants?adminCode=${ADMIN}`, { cache: 'no-store' })
      if (res.ok) {
        const d = await res.json()
        setRows(d.tenants)
      }
    } catch {
      toast({ title: 'خطأ في الاتصال', variant: 'destructive' })
    }
  }, [toast])

  useEffect(() => {
    void load()
  }, [load])

  const [form, setForm] = useState({ name: '', category: 'clinic', phone: '', plan: 'basic', planDays: '30' })

  const create = async () => {
    if (!form.name.trim()) return
    setBusy(true)
    try {
      const res = await fetch('/api/tenants', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          adminCode: ADMIN,
          name: form.name.trim(),
          category: form.category,
          phone: form.phone.trim() || null,
          plan: form.plan,
          planDays: Number(form.planDays) || 30,
        }),
      })
      const d = await res.json()
      if (!res.ok) {
        toast({ title: 'تعذر الإنشاء', description: d.error, variant: 'destructive' })
        return
      }
      toast({
        title: 'تم إنشاء المنشأة',
        description: `كود الدخول: ${d.tenant.code} — أرسله لصاحب المنشأة`,
      })
      setForm({ name: '', category: 'clinic', phone: '', plan: 'basic', planDays: '30' })
      setOpen(false)
      void load()
    } finally {
      setBusy(false)
    }
  }

  const action = async (id: string, act: string, days?: number) => {
    const res = await fetch(`/api/tenants/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ adminCode: ADMIN, action: act, days }),
    })
    if (!res.ok) {
      const d = await res.json().catch(() => ({}))
      toast({ title: 'فشل الإجراء', description: d.error, variant: 'destructive' })
      return
    }
    toast({ title: 'تم التنفيذ' })
    setExtend(null)
    void load()
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="font-bold text-lg">المنشآت المشتركة</h2>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm">
              <Plus className="h-4 w-4" /> منشأة جديدة
            </Button>
          </DialogTrigger>
          <DialogContent dir="rtl" className="sm:max-w-md bg-slate-900 border-slate-800 text-slate-100">
            <DialogHeader className="text-right">
              <DialogTitle>إضافة منشأة</DialogTitle>
              <DialogDescription>سيتم توليد كود دخول تلقائيًا للمنشأة</DialogDescription>
            </DialogHeader>
            <div className="space-y-3 py-1">
              <div className="space-y-1.5">
                <Label className="text-slate-300">اسم المنشأة</Label>
                <Input
                  className="bg-slate-800 border-slate-700"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="عيادة النور"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-slate-300">النوع</Label>
                  <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })} dir="rtl">
                    <SelectTrigger className="bg-slate-800 border-slate-700">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-slate-900 border-slate-800 text-slate-100">
                      <SelectItem value="clinic">عيادة</SelectItem>
                      <SelectItem value="lab">مختبر</SelectItem>
                      <SelectItem value="office">مكتب خدمات</SelectItem>
                      <SelectItem value="other">أخرى</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-slate-300">الباقة</Label>
                  <Select value={form.plan} onValueChange={(v) => setForm({ ...form, plan: v })} dir="rtl">
                    <SelectTrigger className="bg-slate-800 border-slate-700">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-slate-900 border-slate-800 text-slate-100">
                      {PLANS.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name} — {p.basePriceEGP} ج
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-slate-300">الهاتف</Label>
                  <Input
                    dir="ltr"
                    className="text-left bg-slate-800 border-slate-700"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="01xxxxxxxxx"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-slate-300">مدة الاشتراك (يوم)</Label>
                  <Input
                    type="number"
                    className="bg-slate-800 border-slate-700 tnum"
                    value={form.planDays}
                    onChange={(e) => setForm({ ...form, planDays: e.target.value })}
                  />
                </div>
              </div>
            </div>
            <DialogFooter className="gap-2">
              <Button onClick={() => void create()} disabled={busy || !form.name.trim()} className="font-bold">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'إنشاء'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <Card className="bg-slate-900 border-slate-800">
        <CardContent className="p-0">
          {!rows ? (
            <div className="p-6 space-y-3">
              {[...Array(3)].map((_, i) => (
                <Skeleton key={i} className="h-12 bg-slate-800" />
              ))}
            </div>
          ) : rows.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">لا توجد منشآت بعد</p>
          ) : (
            <div className="overflow-x-auto nice-scroll">
              <Table>
                <TableHeader>
                  <TableRow className="border-slate-800 hover:bg-transparent">
                    <TableHead className="text-slate-400">المنشأة</TableHead>
                    <TableHead className="text-slate-400">الكود</TableHead>
                    <TableHead className="text-slate-400">الباقة</TableHead>
                    <TableHead className="text-slate-400 hidden md:table-cell">تذاكر الشهر</TableHead>
                    <TableHead className="text-slate-400">الحالة</TableHead>
                    <TableHead className="text-slate-400">إجراءات</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((t) => {
                    const days = t.planExpiresAt
                      ? Math.max(0, Math.ceil((new Date(t.planExpiresAt).getTime() - Date.now()) / 86400000))
                      : 0
                    return (
                      <TableRow key={t.id} className="border-slate-800">
                        <TableCell>
                          <p className="font-bold">{t.name}</p>
                          <p className="text-xs text-slate-500">
                            {t.category === 'clinic' ? 'عيادة' : t.category === 'lab' ? 'مختبر' : t.category === 'office' ? 'مكتب خدمات' : 'أخرى'}
                            {' • '}
                            {t.servicesCount} خدمات
                          </p>
                        </TableCell>
                        <TableCell>
                          <button
                            className="font-mono text-xs text-emerald-400 hover:underline flex items-center gap-1"
                            onClick={() => {
                              void navigator.clipboard.writeText(t.code)
                              toast({ title: 'تم نسخ الكود' })
                            }}
                            aria-label={`نسخ كود ${t.name}`}
                          >
                            <span dir="ltr">{t.code}</span>
                            <Copy className="h-3 w-3" />
                          </button>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="border-slate-700 text-slate-300">
                            {t.plan}
                          </Badge>
                          <p className="text-[10px] text-slate-500 mt-1 tnum">متبقي {days} يوم</p>
                        </TableCell>
                        <TableCell className="hidden md:table-cell tnum text-slate-300">
                          {t.ticketsThisMonth}
                        </TableCell>
                        <TableCell>
                          {t.active && t.status === 'active' ? (
                            <Badge className="bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/15">نشط</Badge>
                          ) : t.status === 'suspended' ? (
                            <Badge variant="destructive">موقوف</Badge>
                          ) : (
                            <Badge variant="secondary" className="bg-amber-500/15 text-amber-400 hover:bg-amber-500/15">
                              منتهي
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-1.5 flex-wrap">
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 px-2 text-xs border-slate-700 text-slate-300"
                              onClick={() => {
                                setExtend(t)
                                setExtendDays('30')
                              }}
                            >
                              <CalendarClock className="h-3 w-3" /> تمديد
                            </Button>
                            {t.status === 'active' ? (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 px-2 text-xs border-red-900 text-red-400"
                                onClick={() => void action(t.id, 'suspend')}
                              >
                                <XCircle className="h-3 w-3" /> إيقاف
                              </Button>
                            ) : (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 px-2 text-xs border-emerald-800 text-emerald-400"
                                onClick={() => void action(t.id, 'activate')}
                              >
                                <BadgeCheck className="h-3 w-3" /> تفعيل
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!extend} onOpenChange={(v) => !v && setExtend(null)}>
        <DialogContent dir="rtl" className="sm:max-w-sm bg-slate-900 border-slate-800 text-slate-100">
          <DialogHeader className="text-right">
            <DialogTitle>تمديد اشتراك: {extend?.name}</DialogTitle>
            <DialogDescription>أضف أيامًا فوق المتبقي حاليًا</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5 py-1">
            <Label className="text-slate-300">عدد الأيام</Label>
            <Input
              type="number"
              min={1}
              className="bg-slate-800 border-slate-700 tnum"
              value={extendDays}
              onChange={(e) => setExtendDays(e.target.value)}
            />
          </div>
          <DialogFooter className="gap-2">
            <Button
              className="font-bold"
              onClick={() => extend && void action(extend.id, 'extend', Number(extendDays) || 30)}
              disabled={busy}
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'تمديد'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

// ============================================================
// تبويب أكواد الاشتراك
// ============================================================
function CodesTab() {
  const [codes, setCodes] = useState<LicenseRow[] | null>(null)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [fresh, setFresh] = useState<string[]>([])
  const [form, setForm] = useState({ plan: 'basic', days: '30', qty: '5', note: '' })
  const { toast } = useToast()

  const ADMIN = '8888'

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/license?adminCode=${ADMIN}`, { cache: 'no-store' })
      if (res.ok) {
        const d = await res.json()
        setCodes(d.codes)
      }
    } catch {
      toast({ title: 'خطأ في الاتصال', variant: 'destructive' })
    }
  }, [toast])

  useEffect(() => {
    void load()
  }, [load])

  const generate = async () => {
    setBusy(true)
    try {
      const res = await fetch('/api/license/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          adminCode: ADMIN,
          plan: form.plan,
          days: Number(form.days) || 30,
          qty: Number(form.qty) || 1,
          note: form.note.trim() || null,
        }),
      })
      const d = await res.json()
      if (!res.ok) {
        toast({ title: 'تعذر التوليد', description: d.error, variant: 'destructive' })
        return
      }
      setFresh(d.codes)
      toast({ title: `تم توليد ${d.codes.length} كود`, description: 'انسخها وأرسلها لعملائك' })
      setOpen(false)
      void load()
    } finally {
      setBusy(false)
    }
  }

  const copyAll = () => {
    void navigator.clipboard.writeText(fresh.join('\n'))
    toast({ title: 'تم نسخ كل الأكواد' })
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="font-bold text-lg">أكواد الاشتراك الشهري</h2>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm">
              <Plus className="h-4 w-4" /> توليد أكواد
            </Button>
          </DialogTrigger>
          <DialogContent dir="rtl" className="sm:max-w-md bg-slate-900 border-slate-800 text-slate-100">
            <DialogHeader className="text-right">
              <DialogTitle>توليد أكواد اشتراك</DialogTitle>
              <DialogDescription>كل كود يعمل مرة واحدة ويمنح مدة محددة</DialogDescription>
            </DialogHeader>
            <div className="grid grid-cols-2 gap-3 py-1">
              <div className="space-y-1.5">
                <Label className="text-slate-300">الباقة</Label>
                <Select value={form.plan} onValueChange={(v) => setForm({ ...form, plan: v })} dir="rtl">
                  <SelectTrigger className="bg-slate-800 border-slate-700">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-900 border-slate-800 text-slate-100">
                    {PLANS.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-slate-300">المدة (يوم)</Label>
                <Input
                  type="number"
                  className="bg-slate-800 border-slate-700 tnum"
                  value={form.days}
                  onChange={(e) => setForm({ ...form, days: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-slate-300">العدد</Label>
                <Input
                  type="number"
                  min={1}
                  max={50}
                  className="bg-slate-800 border-slate-700 tnum"
                  value={form.qty}
                  onChange={(e) => setForm({ ...form, qty: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-slate-300">ملاحظة</Label>
                <Input
                  className="bg-slate-800 border-slate-700"
                  value={form.note}
                  onChange={(e) => setForm({ ...form, note: e.target.value })}
                  placeholder="عميل تجريبي"
                />
              </div>
            </div>
            <DialogFooter className="gap-2">
              <Button onClick={() => void generate()} disabled={busy} className="font-bold">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'توليد'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {fresh.length > 0 && (
        <Card className="bg-emerald-500/10 border-emerald-500/30">
          <CardContent className="p-4 space-y-2">
            <div className="flex items-center justify-between">
              <p className="font-bold text-emerald-400">الأكواد الجديدة ({fresh.length})</p>
              <Button size="sm" variant="outline" className="border-emerald-600 text-emerald-400" onClick={copyAll}>
                <Copy className="h-3.5 w-3.5" /> نسخ الكل
              </Button>
            </div>
            <div className="flex flex-wrap gap-2">
              {fresh.map((c) => (
                <button
                  key={c}
                  dir="ltr"
                  className="font-mono text-sm bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 hover:border-emerald-500 transition-colors"
                  onClick={() => {
                    void navigator.clipboard.writeText(c)
                    toast({ title: `تم نسخ ${c}` })
                  }}
                >
                  {c}
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Card className="bg-slate-900 border-slate-800">
        <CardContent className="p-0">
          {!codes ? (
            <div className="p-6 space-y-3">
              {[...Array(4)].map((_, i) => (
                <Skeleton key={i} className="h-10 bg-slate-800" />
              ))}
            </div>
          ) : codes.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">لا توجد أكواد بعد</p>
          ) : (
            <div className="overflow-x-auto nice-scroll max-h-96">
              <Table>
                <TableHeader>
                  <TableRow className="border-slate-800 hover:bg-transparent">
                    <TableHead className="text-slate-400">الكود</TableHead>
                    <TableHead className="text-slate-400">الباقة</TableHead>
                    <TableHead className="text-slate-400">المدة</TableHead>
                    <TableHead className="text-slate-400">الحالة</TableHead>
                    <TableHead className="text-slate-400 hidden md:table-cell">استخدمه</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {codes.map((c) => (
                    <TableRow key={c.id} className="border-slate-800">
                      <TableCell>
                        <button
                          dir="ltr"
                          className="font-mono text-xs text-emerald-400 hover:underline"
                          onClick={() => {
                            void navigator.clipboard.writeText(c.code)
                            toast({ title: 'تم النسخ' })
                          }}
                        >
                          {c.code}
                        </button>
                      </TableCell>
                      <TableCell className="text-slate-300">{c.planName}</TableCell>
                      <TableCell className="tnum text-slate-300">{c.days} يوم</TableCell>
                      <TableCell>
                        {c.used ? (
                          <Badge variant="secondary" className="bg-slate-800 text-slate-400">مستخدم</Badge>
                        ) : (
                          <Badge className="bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/15">متاح</Badge>
                        )}
                      </TableCell>
                      <TableCell className="hidden md:table-cell text-slate-400 text-xs">
                        {c.usedByTenant ?? c.note ?? '—'}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

// ============================================================
// تبويب حاسبة الأسعار — تختار استراتيجيتك بسعر تنافسي
// ============================================================
function PricingTab() {
  const [targetTenants, setTargetTenants] = useState(20)
  const [avgTicketsPerTenant, setAvgTicketsPerTenant] = useState(400)
  const [whatsappEnabled, setWhatsappEnabled] = useState(true)
  const [brandingEnabled, setBrandingEnabled] = useState(false)

  const result = useMemo(() => {
    // تكلفة البنية التحتية التقديرية لكل منشأة شهريًا (جنيه)
    const baseCostPerTenant = 45 // استضافة + قاعدة بيانات + سوكيت
    const costPerTicket = 0.02 // تخزين ومعالجة
    const whatsappCostPerTenant = whatsappEnabled ? 60 : 0 // تكامل واتساب API
    const brandingCost = brandingEnabled ? 25 : 0 // علامة بيضاء

    const infraCostPerTenant =
      baseCostPerTenant + avgTicketsPerTenant * costPerTicket + whatsappCostPerTenant + brandingCost

    // تراكب خصم الكم — كل ما زاد عدد العملاء قلّ السعر لتنافسية أعلى
    const volumeFactor = targetTenants >= 100 ? 0.8 : targetTenants >= 50 ? 0.9 : 1

    const suggested = PLANS.map((p) => {
      const marketMedian = p.basePriceEGP // متوسط السوق المصري لأدوات مشابهة
      const costPlus = infraCostPerTenant / 0.7 // هامش ربح 30%
      const price = Math.round(((marketMedian + costPlus) / 2) * volumeFactor / 10) * 10
      const profit = price - infraCostPerTenant
      return {
        plan: p,
        price,
        infraCost: Math.round(infraCostPerTenant),
        profit: Math.round(profit),
        marginPct: Math.round((profit / price) * 100),
      }
    })

    const pro = suggested[1]
    const monthlyRevenue = pro.price * targetTenants
    const monthlyCost = infraCostPerTenant * targetTenants
    const yearlyProfit = (monthlyRevenue - monthlyCost) * 12

    return { suggested, monthlyRevenue, monthlyCost, yearlyProfit }
  }, [targetTenants, avgTicketsPerTenant, whatsappEnabled, brandingEnabled])

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="bg-slate-900 border-slate-800">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-bold flex items-center gap-2">
            <Calculator className="h-5 w-5 text-emerald-400" />
            مدخلات السوق
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-3">
            <div className="flex justify-between">
              <Label className="text-slate-300">عدد المنشآت المستهدفة شهريًا</Label>
              <span className="font-black tnum text-emerald-400">{targetTenants}</span>
            </div>
            <Slider
              value={[targetTenants]}
              min={5}
              max={200}
              step={5}
              onValueChange={(v) => setTargetTenants(v[0])}
              aria-label="عدد المنشآت"
            />
            <p className="text-xs text-slate-500">كل ما زاد حجمك تقدر تنزل سعر الكيلو وتكسر السوق</p>
          </div>

          <div className="space-y-3">
            <div className="flex justify-between">
              <Label className="text-slate-300">متوسط التذاكر لكل منشأة شهريًا</Label>
              <span className="font-black tnum text-emerald-400">{avgTicketsPerTenant}</span>
            </div>
            <Slider
              value={[avgTicketsPerTenant]}
              min={100}
              max={3000}
              step={100}
              onValueChange={(v) => setAvgTicketsPerTenant(v[0])}
              aria-label="متوسط التذاكر"
            />
          </div>

          <div className="flex items-center justify-between rounded-xl bg-slate-800/60 p-3.5">
            <div>
              <p className="font-bold text-sm">تكامل واتساب / SMS</p>
              <p className="text-xs text-slate-500">يزيد التكلفة ~60ج/منشأة لكنه يرفع قيمة الباقة</p>
            </div>
            <Switch checked={whatsappEnabled} onCheckedChange={setWhatsappEnabled} aria-label="واتساب" />
          </div>

          <div className="flex items-center justify-between rounded-xl bg-slate-800/60 p-3.5">
            <div>
              <p className="font-bold text-sm">علامة تجارية مخصصة (White Label)</p>
              <p className="text-xs text-slate-500">اسم وشعار المنشأة بدل Axentro — مميز تنافسي قوي</p>
            </div>
            <Switch checked={brandingEnabled} onCheckedChange={setBrandingEnabled} aria-label="علامة مخصصة" />
          </div>
        </CardContent>
      </Card>

      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          {result.suggested.map((s) => (
            <Card key={s.plan.id} className="bg-gradient-to-br from-slate-900 to-emerald-950/40 border-slate-800">
              <CardContent className="p-4 space-y-1.5 text-center">
                <p className="text-xs text-slate-400">{s.plan.name}</p>
                <p className="text-3xl font-black tnum text-emerald-400">{s.price}</p>
                <p className="text-xs text-slate-500">جنيه / شهريًا</p>
                <div className="text-[11px] text-slate-400 pt-2 space-y-0.5 border-t border-slate-800">
                  <p>تكلفة: {s.infraCost}ج</p>
                  <p className="text-emerald-500">ربح: {s.profit}ج ({s.marginPct}%)</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card className="bg-slate-900 border-slate-800">
          <CardContent className="p-4 space-y-2.5 text-sm">
            <p className="font-bold text-slate-200 flex items-center gap-2">
              <Users className="h-4 w-4 text-emerald-400" />
              توقّع الإيراد عند {targetTenants} منشأة (باقة الاحترافية)
            </p>
            <div className="flex justify-between text-slate-400">
              <span>الإيراد الشهري</span>
              <span className="font-black tnum text-slate-100">{result.monthlyRevenue.toLocaleString('ar-EG')} ج</span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>تكلفة التشغيل الشهرية</span>
              <span className="tnum">~{result.monthlyCost.toLocaleString('ar-EG')} ج</span>
            </div>
            <div className="flex justify-between text-slate-400 border-t border-slate-800 pt-2.5">
              <span className="font-bold">الربح السنوي المتوقع</span>
              <span className="font-black tnum text-emerald-400">{result.yearlyProfit.toLocaleString('ar-EG')} ج</span>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-emerald-500/10 border-emerald-500/30">
          <CardContent className="p-4 text-xs text-slate-300 space-y-2">
            <p className="font-bold text-emerald-400 text-sm">خلاصة استراتيجية التسعير</p>
            <p>
              السعر المقترح = متوسط بين (سعر السوق المصري لأدوات الطوابير المشابهة) و(التكلفة + هامش 30%)، مع خصم
              حجم تلقائي عند التوسع — ده يخليك تنافسي قدام الحلول المستوردة (1500-3000ج) وتحقق هامش صحي في نفس الوقت.
            </p>
            <p className="text-slate-400">
              نصيحة: ابدأ بباقة الأساسية كسعير دخول (حتى 3 خدمات) وارفع للتراكم — معظم المنشآت هتترقى للاحترافية خلال
              أول شهرين بمجرد ما يشوفوا تقارير الانتظار الفعلي.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
