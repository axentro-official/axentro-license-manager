'use client'

// ============================================================
// لوحة التراخيص — توثيق رابط التحقق الموحد
// رابط واحد لكل المشاريع — بديل Google Apps Script
// ============================================================

import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Globe, Loader2, Rocket, TerminalSquare } from 'lucide-react'
import { CopyBtn } from './lm-shared'

const VERIFY_URL = '/api/verify'

const CURL_SAMPLE = `curl -X POST "${typeof window !== 'undefined' ? window.location.origin : 'https://your-domain.com'}${VERIFY_URL}" \\
  -H "Content-Type: application/json" \\
  -d '{"key":"AX-XXXX-XXXX-XXXX","fp":"DEVICE_FINGERPRINT","screen":"1920x1080","tz":"Africa/Cairo","lang":"ar-EG"}'`

const JS_SAMPLE = `// 1) توليد بصمة الجهاز (مرة واحدة وتُخزَّن)
async function getFingerprint() {
  const raw = [
    navigator.userAgent,
    navigator.language,
    screen.width + 'x' + screen.height + 'x' + screen.colorDepth,
    new Date().getTimezoneOffset(),
    navigator.hardwareConcurrency,
  ].join('|')
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw))
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('')
}

// 2) التحقق عند تشغيل برنامجك (رابط واحد لكل المشاريع)
// بيانات الشاشة والوقت واللغة تظهر لك داخل لوحة التراخيص
const res = await fetch('${typeof window !== 'undefined' ? window.location.origin : 'https://your-domain.com'}${VERIFY_URL}', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    key: licenseKey,
    fp: await getFingerprint(),
    screen: screen.width + 'x' + screen.height,
    tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
    lang: navigator.language
  })
})
const data = await res.json()

// data.status:
// active    ✅ ساري — اعرض days_left/hours_left/minutes_left
// expired   🛑 انتهى — اطلب التجديد
// suspended ⛔ موقوف إداريًا
// locked    🔒 المفتاح مقفول على جهاز آخر
// invalid   ❌ مفتاح غير موجود`

export default function ApiDocsSection() {
  const [testKey, setTestKey] = useState('')
  const [testResult, setTestResult] = useState<string>('')
  const [testing, setTesting] = useState(false)

  const runTest = async () => {
    if (!testKey.trim() || testing) return
    setTesting(true)
    setTestResult('')
    try {
      const res = await fetch(`${VERIFY_URL}?key=${encodeURIComponent(testKey.trim())}&fp=`, {
        cache: 'no-store',
      })
      const d = await res.json()
      setTestResult(JSON.stringify(d, null, 2))
    } catch {
      setTestResult('تعذر الاتصال')
    } finally {
      setTesting(false)
    }
  }

  const statusColor = (s: string) =>
    s === 'active'
      ? 'text-emerald-400'
      : s === 'locked' || s === 'suspended'
        ? 'text-orange-400'
        : s === 'expired'
          ? 'text-red-400'
          : 'text-neutral-400'

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-black text-neutral-100">رابط التحقق الموحد</h1>
        <p className="mt-1 text-sm leading-7 text-neutral-400">
          <span className="font-bold text-ax-accent">رابط واحد لكل مشاريعك</span> — بدل ما يكون لكل مشروع
          رابط Google Script منفصل، كل برامجك تتصل هنا والنظام يعرف الترخيص من المفتاح نفسه.
        </p>
      </div>

      {/* الرابط */}
      <Card className="border-ax-accent/25 bg-gradient-to-l from-ax-accent/5 to-transparent">
        <CardContent className="p-5">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-ax-accent/10">
              <Globe className="h-5 w-5 text-ax-accent" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] text-neutral-500">نقطة التحقق (GET أو POST)</p>
              <p className="truncate font-black tracking-wide text-ax-accent tnum" dir="ltr">
                {VERIFY_URL}
              </p>
            </div>
            <CopyBtn value={VERIFY_URL} label="نسخ الرابط" variant="outline" className="border-ax-accent/30 text-ax-accent" />
          </div>
        </CardContent>
      </Card>

      {/* الحالات */}
      <Card className="border-neutral-800 bg-neutral-900/50">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-extrabold text-neutral-200">الاستجابات الممكنة</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2 sm:grid-cols-2">
          {[
            ['active', '✅ ساري — مع الوقت المتبقي بالتفصيل'],
            ['expired', '🛑 انتهت المدة — حدّث البرنامج للوضع المقفول'],
            ['suspended', '⛔ موقوف إداريًا من اللوحة'],
            ['locked', '🔒 محاولة من جهاز مختلف — منع إعادة استخدام المفتاح'],
            ['invalid', '❌ المفتاح غير موجود'],
            ['error', '⚠️ خطأ في الطلب (مفتاح مفقود مثلًا)'],
          ].map(([s, desc]) => (
            <div key={s} className="flex items-center gap-2.5 rounded-xl bg-neutral-950/70 px-3.5 py-2.5">
              <Badge variant="outline" className={`border-neutral-700 tnum ${statusColor(s)}`} dir="ltr">
                {s}
              </Badge>
              <span className="text-xs text-neutral-400">{desc}</span>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* أمثلة كود */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="border-neutral-800 bg-neutral-900/50">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-extrabold text-neutral-200">
              <TerminalSquare className="h-4 w-4 text-ax-accent" /> مثال سريع (cURL)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <pre className="nice-scroll max-h-44 overflow-auto rounded-xl bg-neutral-950 p-4 text-[11px] leading-6 text-neutral-300" dir="ltr">
              {CURL_SAMPLE}
            </pre>
            <CopyBtn value={CURL_SAMPLE} label="نسخ المثال" variant="outline" className="mt-2 border-neutral-700 text-neutral-300" />
          </CardContent>
        </Card>

        <Card className="border-neutral-800 bg-neutral-900/50">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-extrabold text-neutral-200">
              <Rocket className="h-4 w-4 text-ax-accent" /> كود جاهز لبرامجك (JavaScript)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <pre className="nice-scroll max-h-72 overflow-auto rounded-xl bg-neutral-950 p-4 text-[11px] leading-6 text-neutral-300" dir="ltr">
              {JS_SAMPLE}
            </pre>
            <CopyBtn value={JS_SAMPLE} label="نسخ الكود" variant="outline" className="mt-2 border-neutral-700 text-neutral-300" />
          </CardContent>
        </Card>
      </div>

      {/* بيانات الجهاز داخل اللوحة */}
      <Card className="border-ax-accent/25 bg-ax-accent/[0.03]">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-extrabold text-neutral-200">🕵️ بيانات جهاز العميل داخل لوحتك</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm leading-7 text-neutral-400">
          <p>
            كل تحقق بيسجّل تلقائيًا: <span className="font-bold text-ax-accent">IP</span> +{' '}
            <span className="font-bold text-ax-accent">الدولة والمدينة</span> من الـ IP + نوع الجهاز (كمبيوتر/موبايل/تابلت)
            + نظام التشغيل + المتصفح + دقة الشاشة + المنطقة الزمنية + اللغة.
          </p>
          <p>
            هتلاقيها في تبويب «التراخيص» تحت عمود «الجهاز»، وكاملة بالتفصيل داخل «التفاصيل والسجل» مع{' '}
            <span className="font-bold text-ax-accent">سجل التحققات</span> لكل محاولة (حتى المحاولات من أجهزة تانية — اللي بتترجع locked).
          </p>
        </CardContent>
      </Card>

      {/* اختبار حي */}
      <Card className="border-neutral-800 bg-neutral-900/50">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-extrabold text-neutral-200">جرّب بنفسك الآن</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-52 flex-1 space-y-1.5">
              <Label className="text-xs text-neutral-400">مفتاح ترخيص</Label>
              <Input
                dir="ltr"
                placeholder="AX-XXXX-XXXX-XXXX"
                className="bg-neutral-950 border-neutral-800 text-left tnum"
                value={testKey}
                onChange={(e) => setTestKey(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && void runTest()}
              />
            </div>
            <Button
              onClick={() => void runTest()}
              disabled={testing || !testKey.trim()}
              className="bg-ax-accent text-ax-btn-text hover:bg-ax-accent-dark font-bold"
            >
              {testing ? <Loader2 className="h-4 w-4 animate-spin" /> : 'تحقق'}
            </Button>
          </div>
          {testResult ? (
            <pre className="nice-scroll max-h-52 overflow-auto rounded-xl bg-neutral-950 p-4 text-[11px] leading-6 text-emerald-300" dir="ltr">
              {testResult}
            </pre>
          ) : null}
          <p className="text-[11px] leading-5 text-neutral-600">
            ملاحظة: الاختبار هنا بدون بصمة جهاز (fp فارغة) — يعني مش هيقفل الترخيص على جهازك.
            في برامجك الحقيقية ابعت البصمة دايمًا.
          </p>
        </CardContent>
      </Card>

      {/* الهجرة من Google Script */}
      <Card className="border-neutral-800 bg-neutral-900/50">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-extrabold text-neutral-200">الترحيل من نظام Google Sheets القديم</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm leading-7 text-neutral-400">
          <p>
            <span className="font-bold text-ax-accent">1.</span> من تبويب «التراخيص» اضغط «استيراد قديم» والصق صفوف
            الشيت القديم (هتتفهم تلقائيًا بنفس ترتيب الأعمدة، ومنها بصمة الجهاز المقفول عليها).
          </p>
          <p>
            <span className="font-bold text-ax-accent">2.</span> في كود برنامجك القديم (مثل زجاجه هوم) غيّر رابط
            التحقق من رابط script.google.com إلى رابط التحقق الموحد هنا — نفس منطق status والحقول.
          </p>
          <p>
            <span className="font-bold text-ax-accent">3.</span> التراخيص القديمة (ZG-) تفضل شغالة زي ما هي، وكل
            ترخيص جديد هيخرج بالبادئة الموحدة <span className="font-bold text-ax-accent" dir="ltr">AX-</span>.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
