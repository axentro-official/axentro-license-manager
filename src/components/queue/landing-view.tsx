'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import {
  ArrowLeft,
  BellRing,
  Check,
  Clock,
  FlaskConical,
  Landmark,
  Plane,
  QrCode,
  RefreshCw,
  Scissors,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Stethoscope,
  Ticket,
  TicketCheck,
  Timer,
  Zap,
} from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { getMyTickets, navigate } from '@/lib/navigation'

/* ============ بيانات ثابتة للصفحة ============ */

const FEATURES = [
  {
    icon: Zap,
    title: 'حجز فوري',
    desc: 'العميل يمسح كود QR المعلّق داخل المكان، يختار الخدمة، وتطلعله تذكرة ذكية رقمية حية على موبايله في ثواني — من غير تطبيق ومن غير تسجيل معقّد.',
  },
  {
    icon: Timer,
    title: 'وقت فعلي مش تقديري',
    desc: 'النظام بيتعلم من متوسط زمن الخدمة الحقيقي عندك ويحدّث وقت الدخول المتوقع لكل عميل أول بأول بشكل لحظي، فيعرف يقعد فين ويمتى يتحرك.',
  },
  {
    icon: BellRing,
    title: 'تنبيه ذكي قبل دورك',
    desc: 'لما يقرب دور العميل — مثلاً 15 دقيقة — يوصله إشعار تلقائي على موبايله يهدّيه إن دوره قرّب، فيرجع في وقته بالظبط بدون تكدس.',
  },
] as const

const STEPS = [
  {
    icon: QrCode,
    title: 'اعلّق كود QR عند الباب',
    desc: 'اطبعه مرة واحدة وعلّقه في مكان ظاهر عند المدخل.',
  },
  {
    icon: Smartphone,
    title: 'العميل يمسح ويختار الخدمة',
    desc: 'من متصفح موبايله مباشرة، بدون تحميل أي تطبيق.',
  },
  {
    icon: Ticket,
    title: 'ياخد تذكرة رقمية حية ووقت متوقع',
    desc: 'التذكرة بتتحدث لحظيًا مع تقدم الطابور.',
  },
  {
    icon: BellRing,
    title: 'التنبيه الذكي يوصله قبل دوره',
    desc: 'يرجع في وقته بالظبط من غير انتظار في الصالة.',
  },
] as const

const AUDIENCES = [
  { icon: Stethoscope, label: 'عيادات' },
  { icon: FlaskConical, label: 'مختبرات تحاليل' },
  { icon: Landmark, label: 'مكاتب حكومية وخدمات' },
  { icon: Scissors, label: 'صالات ومراكز تجميل' },
  { icon: Plane, label: 'مكاتب سياحة وهجرة' },
  { icon: Sparkles, label: 'أي مكان بيقدم خدمة بموعد' },
] as const

const TRUST_ITEMS = [
  { icon: Timer, text: 'متوسط انتظار داخل المكان: أقل من دقيقة' },
  { icon: Zap, text: 'تحديث لحظي في أجزاء من الثانية' },
  { icon: ShieldCheck, text: 'قفل ذكي ضد تضارب الحجوزات' },
] as const

const PLANS = [
  {
    name: 'الأساسية',
    tagline: 'لعيادة صغيرة أو مكان بتبدأ فيه الخطوة الأولى.',
    price: '350',
    features: [
      'حتى 3 خدمات',
      '500 تذكرة شهريًا',
      'تذكرة رقمية حية + QR',
      'تنبيه ذكي قبل الدور',
      'شاشة انتظار واحدة',
    ],
    highlighted: false,
  },
  {
    name: 'الاحترافية',
    tagline: 'للعيادات والمختبرات اللي عندها إقبال عالي يوميًا.',
    price: '750',
    features: [
      'حتى 10 خدمات',
      '2500 تذكرة شهريًا',
      'كل مزايا الأساسية',
      'نوافذ خدمة متعددة',
      'تقارير متوسط الانتظار الفعلي',
    ],
    highlighted: true,
  },
  {
    name: 'المؤسسات',
    tagline: 'لسلاسل العيادات والمستشفيات ومكاتب الخدمة الكبيرة.',
    price: '1500',
    features: [
      'خدمات وتذاكر غير محدودة',
      'تكامل واتساب ورسائل SMS',
      'دعم بأولوية',
      'علامة تجارية مخصصة',
    ],
    highlighted: false,
  },
] as const

/* ============ عناصر مساعدة ============ */

function FadeUp({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode
  className?: string
  delay?: number
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.5, delay, ease: 'easeOut' }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

function Logo() {
  return (
    <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-md shadow-emerald-500/25">
      <TicketCheck className="size-5" />
    </span>
  )
}

function SectionLink({ id, children }: { id: string; children: ReactNode }) {
  return (
    <a
      href={`#${id}`}
      onClick={(event) => {
        event.preventDefault()
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }}
      className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
    >
      {children}
    </a>
  )
}

function SectionHeading({
  tag,
  title,
  subtitle,
}: {
  tag: string
  title: string
  subtitle?: string
}) {
  return (
    <FadeUp className="mx-auto mb-12 max-w-2xl text-center">
      <Badge
        variant="outline"
        className="mb-4 rounded-full border-emerald-200 bg-emerald-50 px-3.5 py-1 text-xs font-bold text-emerald-800"
      >
        {tag}
      </Badge>
      <h2 className="text-3xl font-black tracking-tight text-foreground sm:text-4xl">{title}</h2>
      {subtitle ? (
        <p className="mt-4 text-base leading-8 text-muted-foreground">{subtitle}</p>
      ) : null}
    </FadeUp>
  )
}

/* ============ الشاشة الرئيسية ============ */

export default function LandingView() {
  const [firstTicket, setFirstTicket] = useState<string | null>(null)

  useEffect(() => {
    const tickets = getMyTickets()
    if (tickets.length === 0) return
    const first = tickets[0] ?? null
    const id = window.setTimeout(() => setFirstTicket(first), 0)
    return () => window.clearTimeout(id)
  }, [])

  return (
    <div className="flex min-h-screen flex-col bg-background">
      {/* ===== الشريط العلوي ===== */}
      <header className="sticky top-0 z-50 border-b border-border bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex items-center gap-2.5"
          >
            <Logo />
            <span className="text-xl font-black tracking-tight text-foreground">Axentro</span>
          </button>

          <nav className="hidden items-center gap-7 md:flex">
            <SectionLink id="features">المميزات</SectionLink>
            <SectionLink id="how">كيف يعمل</SectionLink>
            <SectionLink id="pricing">الأسعار</SectionLink>
          </nav>

          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              className="hidden text-muted-foreground lg:inline-flex"
              onClick={() => navigate('?v=admin')}
            >
              لوحة المنصة
            </Button>
            <Button size="sm" onClick={() => navigate('?v=clinic')}>
              <span className="hidden sm:inline">دخول عيادتي</span>
              <span className="sm:hidden">دخول</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* ===== الهيرو ===== */}
        <section className="relative overflow-hidden">
          <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
            <div className="absolute -top-24 left-1/4 size-72 rounded-full bg-emerald-200/40 blur-3xl" />
            <div className="absolute right-0 top-48 size-64 rounded-full bg-teal-200/40 blur-3xl" />
          </div>

          <div className="mx-auto max-w-6xl px-4 pb-16 pt-14 sm:px-6 sm:pt-20 lg:pb-20">
            <div className="grid items-center gap-14 lg:grid-cols-2">
              {/* النص */}
              <FadeUp className="text-center lg:text-right">
                <Badge
                  variant="outline"
                  className="mb-6 rounded-full border-emerald-200 bg-emerald-50 px-4 py-1.5 text-xs font-bold text-emerald-800"
                >
                  <Smartphone className="size-3.5" />
                  بدون تحميل تطبيق • يعمل من متصفح الموبايل
                </Badge>
                <h1 className="text-4xl font-black leading-[1.3] tracking-tight text-foreground sm:text-5xl sm:leading-[1.25] lg:text-[3.4rem]">
                  خلّي عميلك يستنى <span className="text-primary">من بيته</span> مش من صالة الانتظار
                </h1>
                <p className="mx-auto mt-5 max-w-xl text-base leading-8 text-muted-foreground sm:text-lg sm:leading-9 lg:mx-0">
                  Axentro نظام إدارة طوابير ذكي للعيادات والمختبرات ومكاتب الخدمة — عميلك يمسح QR،
                  ياخد تذكرة رقمية حية، يتابع وقته الفعلي، ويوصله تنبيه قبل دوره. صالة انتظار هادية
                  وعملاء مرتاحين.
                </p>

                <div className="mt-9 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:flex-wrap lg:justify-start">
                  {firstTicket ? (
                    <Button
                      size="lg"
                      className="ring-4 ring-emerald-500/15"
                      onClick={() => navigate(`?v=ticket&c=${firstTicket}`)}
                    >
                      <Ticket className="size-4" />
                      تذكرتي الحالية
                    </Button>
                  ) : null}
                  <Button size="lg" onClick={() => navigate('?v=join')}>
                    جرّب كعميل — احجز تذكرة
                    <ArrowLeft className="size-4" />
                  </Button>
                  <Button size="lg" variant="outline" onClick={() => navigate('?v=display')}>
                    شوف شاشة الانتظار
                  </Button>
                  <Button size="lg" variant="outline" onClick={() => navigate('?v=clinic')}>
                    لوحة العيادة
                  </Button>
                </div>
              </FadeUp>

              {/* موك أب الموبايل */}
              <FadeUp delay={0.15} className="relative mx-auto w-full max-w-[350px]">
                <div
                  aria-hidden
                  className="absolute inset-8 -z-10 rounded-[3rem] bg-gradient-to-br from-emerald-300/50 to-teal-200/40 blur-2xl"
                />

                <motion.div
                  animate={{ y: [0, -8, 0] }}
                  transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
                  className="absolute -right-6 top-8 z-10 hidden rounded-2xl border border-border bg-card/95 px-4 py-3 shadow-lg shadow-emerald-900/10 backdrop-blur sm:block"
                >
                  <div className="flex items-center gap-2 text-xs font-bold text-foreground">
                    <span className="flex size-7 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                      <RefreshCw className="size-3.5" />
                    </span>
                    تحديث لحظي للطابور
                  </div>
                  <p className="mt-1 text-[11px] text-muted-foreground">تم نداء A-011 — الشباك 2</p>
                </motion.div>

                <div className="rounded-[2.2rem] border border-emerald-100 bg-gradient-to-b from-emerald-50 via-white to-white p-4 shadow-2xl shadow-emerald-900/10">
                  <div className="rounded-[1.7rem] border border-border bg-card p-5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white">
                          <TicketCheck className="size-4.5" />
                        </span>
                        <div>
                          <p className="text-[11px] leading-4 text-muted-foreground">
                            عيادة النخبة لطب الأسنان
                          </p>
                          <p className="text-xs font-bold text-foreground">تذكرتك الرقمية</p>
                        </div>
                      </div>
                      <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
                        <span className="relative flex size-1.5">
                          <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-500 opacity-75" />
                          <span className="relative inline-flex size-1.5 rounded-full bg-emerald-500" />
                        </span>
                        حية
                      </span>
                    </div>

                    <div className="mt-7 text-center">
                      <p className="tnum text-5xl font-black tracking-widest text-foreground">
                        A-014
                      </p>
                      <p className="mt-2.5 text-sm font-medium text-muted-foreground">
                        أنت رقم <span className="font-black text-emerald-700">3</span> في الطابور
                      </p>
                    </div>

                    <div className="mt-6">
                      <div className="h-2.5 overflow-hidden rounded-full bg-emerald-100">
                        <div className="h-full w-[68%] rounded-full bg-gradient-to-l from-emerald-500 to-teal-400" />
                      </div>
                      <div className="mt-2.5 flex items-center justify-between text-[11px] text-muted-foreground">
                        <span className="flex items-center gap-1.5">
                          <Clock className="size-3.5" />
                          الوقت المتوقع 4:15 م
                        </span>
                        <span className="tnum font-bold text-emerald-700">68%</span>
                      </div>
                    </div>

                    <div className="mt-6 flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3">
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white shadow-sm">
                        <BellRing className="size-4" />
                      </span>
                      <div>
                        <p className="text-xs font-bold text-emerald-900">
                          تنبيه: دورك بعد 15 دقيقة
                        </p>
                        <p className="text-[11px] text-emerald-700">
                          هنوصلك إشعار على موبايلك لما يقرب دورك
                        </p>
                      </div>
                    </div>

                    <div className="mt-5 flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
                      <ShieldCheck className="size-3.5 text-emerald-600" />
                      تذكرتك محفوظة على موبايلك — مش هتضيع
                    </div>
                  </div>
                </div>
              </FadeUp>
            </div>
          </div>
        </section>

        {/* ===== شريط الثقة ===== */}
        <div className="border-y border-border bg-muted/40">
          <FadeUp>
            <div className="mx-auto grid max-w-6xl grid-cols-1 gap-4 px-4 py-6 sm:grid-cols-3 sm:px-6">
              {TRUST_ITEMS.map((item) => {
                const Icon = item.icon
                return (
                  <div
                    key={item.text}
                    className="flex items-center justify-center gap-2.5 text-sm font-semibold text-foreground"
                  >
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                      <Icon className="size-4" />
                    </span>
                    {item.text}
                  </div>
                )
              })}
            </div>
          </FadeUp>
        </div>

        {/* ===== المميزات ===== */}
        <section id="features" className="scroll-mt-20 py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <SectionHeading
              tag="المميزات"
              title="كل اللي محتاجه عشان طابورك يمشي بنفسه"
              subtitle="3 مميزات ذكية بتفرق فعليًا في يوم العميل وفريقك — من أول المسح لحد التنبيه."
            />
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((feature, index) => {
                const Icon = feature.icon
                return (
                  <FadeUp key={feature.title} delay={index * 0.08} className="h-full">
                    <Card className="h-full rounded-2xl border-border bg-card transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:shadow-emerald-900/10">
                      <CardContent className="flex h-full flex-col gap-4 pt-2">
                        <span className="flex size-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-md shadow-emerald-500/25">
                          <Icon className="size-6" />
                        </span>
                        <h3 className="text-lg font-extrabold text-foreground">{feature.title}</h3>
                        <p className="text-sm leading-7 text-muted-foreground">{feature.desc}</p>
                      </CardContent>
                    </Card>
                  </FadeUp>
                )
              })}
            </div>
          </div>
        </section>

        {/* ===== كيف يعمل ===== */}
        <section id="how" className="scroll-mt-20 bg-secondary/40 py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <SectionHeading
              tag="كيف يعمل"
              title="من كود QR لتذكرة حية في 4 خطوات"
              subtitle="إعداد بسيط مرة واحدة، وبعدها النظام شغال لوحده ويدير الانتظار مكانك."
            />
            <div className="relative">
              <div
                aria-hidden
                className="absolute left-[12%] right-[12%] top-[52px] z-0 hidden border-t-2 border-dashed border-emerald-400/50 lg:block"
              />
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {STEPS.map((step, index) => {
                  const Icon = step.icon
                  return (
                    <FadeUp key={step.title} delay={index * 0.08} className="relative z-10 h-full">
                      <div className="flex h-full flex-col items-center rounded-2xl border border-border bg-card p-6 text-center shadow-sm">
                        <div className="relative">
                          <span className="flex size-14 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-md shadow-emerald-500/25">
                            <Icon className="size-7" />
                          </span>
                          <span className="tnum absolute -left-2.5 -top-2.5 flex size-6 items-center justify-center rounded-full border-2 border-background bg-foreground text-[11px] font-black text-background">
                            {index + 1}
                          </span>
                        </div>
                        <h3 className="mt-5 text-base font-extrabold leading-7 text-foreground">
                          {step.title}
                        </h3>
                        <p className="mt-2 text-sm leading-7 text-muted-foreground">{step.desc}</p>
                      </div>
                    </FadeUp>
                  )
                })}
              </div>
            </div>
          </div>
        </section>

        {/* ===== لمن Axentro؟ ===== */}
        <section className="py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <SectionHeading
              tag="لمن Axentro؟"
              title="مين اللي بيستخدم Axentro؟"
              subtitle="أي مكان بيستقبل عملاء وبيخلّيهم يستنوا لدورهم — Axentro يخلي الاستنى نفسه تجربة مريحة."
            />
            <FadeUp className="flex flex-wrap justify-center gap-3">
              {AUDIENCES.map((audience) => {
                const Icon = audience.icon
                return (
                  <span
                    key={audience.label}
                    className="flex items-center gap-2.5 rounded-full border border-border bg-card px-5 py-2.5 text-sm font-semibold text-foreground shadow-sm transition-colors hover:border-emerald-300 hover:bg-emerald-50"
                  >
                    <Icon className="size-4 text-emerald-600" />
                    {audience.label}
                  </span>
                )
              })}
            </FadeUp>
          </div>
        </section>

        {/* ===== الأسعار ===== */}
        <section id="pricing" className="scroll-mt-20 bg-secondary/40 py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <SectionHeading
              tag="الأسعار"
              title="باقات بسيطة ومن غير مفاجآت"
              subtitle="ابدأ بالباقة اللي تناسب حجم مكانك دلوقتي، وطوّرها في أي وقت لما تحتاج."
            />
            <div className="grid items-stretch gap-8 pt-4 lg:grid-cols-3 lg:gap-6">
              {PLANS.map((plan) => (
                <div key={plan.name} className="relative h-full">
                  {plan.highlighted ? (
                    <Badge className="absolute -top-3.5 left-1/2 z-10 -translate-x-1/2 rounded-full bg-gradient-to-l from-emerald-600 to-teal-500 px-4 py-1 text-xs font-bold text-white shadow-lg shadow-emerald-500/30">
                      الأكثر اختيارًا
                    </Badge>
                  ) : null}
                  <Card
                    className={`flex h-full flex-col rounded-2xl ${
                      plan.highlighted
                        ? 'border-emerald-500 shadow-xl shadow-emerald-500/15 ring-2 ring-emerald-500/25 lg:-translate-y-2'
                        : 'border-border shadow-sm'
                    }`}
                  >
                    <CardHeader>
                      <CardTitle className="text-lg font-extrabold">{plan.name}</CardTitle>
                      <CardDescription>{plan.tagline}</CardDescription>
                    </CardHeader>
                    <CardContent className="flex flex-1 flex-col">
                      <div className="flex items-baseline gap-2 border-b border-border pb-5">
                        <span className="tnum text-4xl font-black text-foreground">
                          {plan.price}
                        </span>
                        <span className="text-sm font-semibold text-muted-foreground">ج/شهر</span>
                      </div>
                      <ul className="mt-6 flex-1 space-y-3.5">
                        {plan.features.map((feature) => (
                          <li key={feature} className="flex items-start gap-2.5 text-sm">
                            <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                              <Check className="size-3" strokeWidth={3} />
                            </span>
                            <span className="leading-6 text-foreground">{feature}</span>
                          </li>
                        ))}
                      </ul>
                    </CardContent>
                    <CardFooter>
                      <Button
                        className="w-full"
                        size="lg"
                        variant={plan.highlighted ? 'default' : 'outline'}
                        onClick={() => navigate('?v=admin')}
                      >
                        ابدأ دلوقتي
                      </Button>
                    </CardFooter>
                  </Card>
                </div>
              ))}
            </div>

            <FadeUp className="mt-12 flex flex-col items-center justify-center gap-4 text-center sm:flex-row sm:gap-6">
              <p className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
                <ShieldCheck className="size-4 text-emerald-600" />
                تبتدأ تجربة مجانية 7 أيام — بدون بطاقة بنكية
              </p>
              <Button size="lg" onClick={() => navigate('?v=admin')}>
                ابدأ دلوقتي
                <ArrowLeft className="size-4" />
              </Button>
            </FadeUp>
          </div>
        </section>

        {/* ===== دعوة أخيرة ===== */}
        <section className="py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <FadeUp>
              <div className="relative overflow-hidden rounded-3xl bg-gradient-to-l from-emerald-700 via-emerald-600 to-teal-600 px-6 py-14 text-center shadow-2xl shadow-emerald-900/20 sm:px-12">
                <div aria-hidden className="absolute -left-16 -top-16 size-52 rounded-full bg-white/10" />
                <div aria-hidden className="absolute -bottom-24 -right-12 size-72 rounded-full bg-white/10" />
                <div className="relative">
                  <span className="mx-auto mb-6 flex size-14 items-center justify-center rounded-2xl bg-white/15 text-white ring-1 ring-white/30 backdrop-blur">
                    <TicketCheck className="size-7" />
                  </span>
                  <h2 className="text-3xl font-black text-white sm:text-4xl">
                    جاهز تحوّل صالة الانتظار لتجربة هادية؟
                  </h2>
                  <p className="mx-auto mt-4 max-w-xl text-base leading-8 text-emerald-50">
                    عميلك يستنى مرتاح من مكانها، وفريقك يشتغل بترتيب — ابدأ تجربة مجانية 7 أيام
                    وشوف الفرق بنفسك.
                  </p>
                  <Button
                    size="lg"
                    className="mt-8 bg-white text-emerald-800 shadow-lg hover:bg-emerald-50"
                    onClick={() => navigate('?v=join')}
                  >
                    احجز تذكرة تجريبية
                    <ArrowLeft className="size-4" />
                  </Button>
                </div>
              </div>
            </FadeUp>
          </div>
        </section>
      </main>

      {/* ===== الفوتر ===== */}
      <footer className="mt-auto border-t border-border bg-muted/30">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
          <div className="flex flex-col items-center justify-between gap-6 md:flex-row md:items-start">
            <div className="flex flex-col items-center gap-3 md:items-start">
              <div className="flex items-center gap-2.5">
                <Logo />
                <span className="text-xl font-black text-foreground">Axentro</span>
              </div>
              <p className="text-sm text-muted-foreground">Axentro — نظام إدارة الطوابير الذكي</p>
            </div>
            <nav className="flex flex-wrap items-center justify-center gap-x-7 gap-y-2.5">
              <SectionLink id="features">المميزات</SectionLink>
              <SectionLink id="pricing">الأسعار</SectionLink>
              <button
                type="button"
                className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                onClick={() => navigate('?v=clinic')}
              >
                دخول العيادات
              </button>
              <button
                type="button"
                className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                onClick={() => navigate('?v=admin')}
              >
                لوحة المنصة
              </button>
            </nav>
          </div>
          <div className="mt-8 border-t border-border pt-6 text-center text-xs text-muted-foreground">
            © 2026 Axentro — جميع الحقوق محفوظة
          </div>
        </div>
      </footer>
    </div>
  )
}
