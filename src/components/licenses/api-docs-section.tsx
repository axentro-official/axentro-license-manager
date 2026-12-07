'use client'

// ============================================================
// لوحة التراخيص — توثيق رابط التحقق الموحد
// رابط واحد لكل المشاريع — بديل Google Apps Script
// ============================================================

import { useEffect, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Globe, Loader2, Rocket, ShieldCheck, TerminalSquare } from 'lucide-react'
import { CopyBtn, lmApi } from './lm-shared'

const VERIFY_URL = '/api/verify'

const ORIGIN = typeof window !== 'undefined' ? window.location.origin : 'https://your-domain.com'

const CURL_SAMPLE = `curl -X POST "${ORIGIN}${VERIFY_URL}" \\
  -H "Content-Type: application/json" \\
  -d '{"key":"AX-XXXX-XXXX-XXXX","fp":"DEVICE_FINGERPRINT","nonce":"RANDOM_VALUE","screen":"1920x1080","tz":"Africa/Cairo","lang":"ar-EG"}'`

function jsSample(publicKey: string) {
  return `// المفتاح العام لتوقيع Axentro (انسخه كما هو داخل برنامجك)
const AXENTRO_PUBLIC_KEY = '${publicKey || 'PUBLIC_KEY_FROM_SETTINGS'}'

// 1) بصمة جهاز ثابتة: خصائص العتاد فقط (لا تتغير مع تحديث المتصفح)
async function getFingerprint() {
  const gl = document.createElement('canvas').getContext('webgl')
  const dbg = gl && gl.getExtension('WEBGL_debug_renderer_info')
  const gpu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : ''
  const raw = [
    screen.width + 'x' + screen.height + 'x' + screen.colorDepth,
    navigator.hardwareConcurrency || '',
    navigator.deviceMemory || '',
    navigator.platform || '',
    Intl.DateTimeFormat().resolvedOptions().timeZone,
    gpu,
  ].join('|')
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw))
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('')
}

// 2) التحقق من توقيع الرد (يمنع أي سيرفر مزيّف)
async function isGenuine(d, key, fp, nonce) {
  if (!d.sig || d.nonce !== nonce) return false
  const der = Uint8Array.from(atob(AXENTRO_PUBLIC_KEY), c => c.charCodeAt(0))
  const pub = await crypto.subtle.importKey('spki', der, { name: 'Ed25519' }, false, ['verify'])
  const msg = ['v1', key, fp, d.status, d.expires_at || '', d.server_time, nonce].join('|')
  const sig = Uint8Array.from(atob(d.sig), c => c.charCodeAt(0))
  return crypto.subtle.verify({ name: 'Ed25519' }, pub, sig, new TextEncoder().encode(msg))
}

// 3) التحقق عند تشغيل برنامجك
const fp = await getFingerprint()
const nonce = crypto.randomUUID()
const res = await fetch('${ORIGIN}${VERIFY_URL}', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    key: licenseKey,
    fp,
    nonce,
    screen: screen.width + 'x' + screen.height,
    tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
    lang: navigator.language
  })
})
const data = await res.json()
const ok = data.status === 'active' && (await isGenuine(data, licenseKey.trim().toUpperCase(), fp, nonce))

// data.status:
// active    ساري: اعرض days_left / hours_left / minutes_left
// expired   انتهت المدة: اطلب التجديد
// suspended موقوف إداريًا
// locked    المفتاح مقفول على جهاز آخر
// invalid   مفتاح غير موجود`
}

export default function ApiDocsSection() {
  const [testKey, setTestKey] = useState('')
  const [testResult, setTestResult] = useState<string>('')
  const [testing, setTesting] = useState(false)
  const [publicKey, setPublicKey] = useState('')
  const fullUrl = `${ORIGIN}${VERIFY_URL}`

  useEffect(() => {
    lmApi<{ verifyPublicKey?: string }>('/api/lm/settings')
      .then((d) => setPublicKey(d.verifyPublicKey ?? ''))
      .catch(() => setPublicKey(''))
  }, [])

  const runTest = async () => {
    if (!testKey.trim() || testing) return
    setTesting(true)
    setTestResult('')
    try {
      const res = await fetch(`${VERIFY_URL}?test=1&key=${encodeURIComponent(testKey.trim())}`, {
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
              <p className="text-[11px] text-neutral-400">نقطة التحقق (GET أو POST)</p>
              <p className="truncate font-black tracking-wide text-ax-accent tnum" dir="ltr">
                {fullUrl}
              </p>
            </div>
            <CopyBtn value={fullUrl} label="نسخ الرابط" variant="outline" className="border-ax-accent/30 text-ax-accent" />
          </div>
        </CardContent>
      </Card>

      <Card className="border-neutral-800 bg-neutral-900/50">
        <CardContent className="space-y-3 p-5">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/10">
              <ShieldCheck className="h-5 w-5 text-emerald-400" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-extrabold text-neutral-200">المفتاح العام لتوقيع الردود (Ed25519)</p>
              <p className="text-xs leading-6 text-neutral-400">
                كل رد من نقطة التحقق موقّع رقميًا. ضع هذا المفتاح داخل برنامجك ليتأكد أن الرد صادر فعلًا من Axentro
                وليس من سيرفر مزيّف.
              </p>
            </div>
            {publicKey ? (
              <CopyBtn value={publicKey} label="نسخ المفتاح" variant="outline" className="border-neutral-700 text-neutral-300" />
            ) : null}
          </div>
          <p className="break-all rounded-xl bg-neutral-950 p-3 text-[11px] leading-6 text-neutral-300 tnum" dir="ltr">
            {publicKey || '...'}
          </p>
        </CardContent>
      </Card>

      {/* الحالات */}
      <Card className="border-neutral-800 bg-neutral-900/50">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-extrabold text-neutral-200">الاستجابات الممكنة</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2 sm:grid-cols-2">
          {[
            ['active', 'ساري، مع الوقت المتبقي بالتفصيل'],
            ['expired', 'انتهت المدة، يتحول البرنامج للوضع المقفول'],
            ['suspended', 'موقوف إداريًا من اللوحة'],
            ['locked', 'محاولة من جهاز مختلف، المفتاح لا يعمل إلا على جهاز واحد'],
            ['invalid', 'المفتاح غير موجود'],
            ['error', 'طلب ناقص: مفتاح أو بصمة جهاز مفقودة'],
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
              {jsSample(publicKey)}
            </pre>
            <CopyBtn value={jsSample(publicKey)} label="نسخ الكود" variant="outline" className="mt-2 border-neutral-700 text-neutral-300" />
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
          <p className="text-[11px] leading-5 text-neutral-400">
            ملاحظة: الاختبار هنا بدون بصمة جهاز (fp فارغة) — يعني مش هيقفل الترخيص على جهازك.
            في برامجك الحقيقية ابعت البصمة دايمًا.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
