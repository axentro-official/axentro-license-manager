// إعدادات النظام المشتركة
// في الإنتاج الحقيقي: ضع ADMIN_CODE في متغيرات البيئة
export const SUPER_ADMIN_CODE = process.env.ADMIN_CODE ?? '8888'

export const INTERNAL_SOCKET_TOKEN = 'queue-internal-2024'
export const SOCKET_EMIT_URL =
  process.env.SOCKET_EMIT_URL ?? 'http://127.0.0.1:3004/emit'

// خطط الاشتراك وأسعارها الاسترشادية (جنيه مصري / شهري)
export interface PlanDef {
  id: 'basic' | 'pro' | 'enterprise'
  name: string
  basePriceEGP: number
  maxServices: number
  maxTicketsPerMonth: number
  features: string[]
}

export const PLANS: PlanDef[] = [
  {
    id: 'basic',
    name: 'الأساسية',
    basePriceEGP: 350,
    maxServices: 3,
    maxTicketsPerMonth: 500,
    features: [
      'حتى 3 خدمات',
      'حتى 500 تذكرة شهريًا',
      'تذكرة رقمية حية + QR',
      'تنبيه ذكي قبل الدور',
      'شاشة انتظار واحدة',
    ],
  },
  {
    id: 'pro',
    name: 'الاحترافية',
    basePriceEGP: 750,
    maxServices: 10,
    maxTicketsPerMonth: 2500,
    features: [
      'حتى 10 خدمات',
      'حتى 2500 تذكرة شهريًا',
      'كل مزايا الأساسية',
      'نوافذ خدمة متعددة',
      'تقارير متوسط الانتظار الفعلي',
      'حتى 3 نوافذ عرض',
    ],
  },
  {
    id: 'enterprise',
    name: 'المؤسسات',
    basePriceEGP: 1500,
    maxServices: 50,
    maxTicketsPerMonth: 100000,
    features: [
      'خدمات وفروع غير محدودة عمليًا',
      'تذاكر غير محدودة',
      'كل مزايا الاحترافية',
      'تكامل واتساب / SMS',
      'دعم فني بأولوية',
      'علامة تجارية مخصصة',
    ],
  },
]

export function getPlan(id: string): PlanDef {
  return PLANS.find((p) => p.id === id) ?? PLANS[0]
}
