'use client'

// ============================================================
// لوحة التراخيص — الإعدادات
// نسبة التنبيه + كلمة المرور + بيانات البراند + البريد الصادر
// ============================================================

import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Loader2, LockKeyhole, Mail, Percent, SendHorizonal, ShieldAlert } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { SecretInput } from '@/components/axentro/secret-input'
import { fmtDT, lmApi, type LmEmailInfo, type LmEmailLog } from './lm-shared'

interface LmSettings {
  alertPercent: number
  adminEmail: string
  brandLink: string
  usingDefaultPassword: boolean
  email?: LmEmailInfo
}

export default function SettingsSection({
  onChanged,
  onLogout,
}: {
  onChanged: () => void
  onLogout: () => void
}) {
  const { toast } = useToast()
  const [settings, setSettings] = useState<LmSettings | null>(null)
  const [alertPercent, setAlertPercent] = useState('20')
  const [adminEmail, setAdminEmail] = useState('')
  const [brandLink, setBrandLink] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [busyGeneral, setBusyGeneral] = useState(false)
  const [busyPassword, setBusyPassword] = useState(false)

  // ----- البريد الصادر -----
  const [emailInfo, setEmailInfo] = useState<LmEmailInfo | null>(null)
  const [smtpUser, setSmtpUser] = useState('')
  const [smtpPass, setSmtpPass] = useState('')
  const [smtpHost, setSmtpHost] = useState('smtp.gmail.com')
  const [smtpPort, setSmtpPort] = useState('465')
  const [emailLogs, setEmailLogs] = useState<LmEmailLog[]>([])
  const [busyEmail, setBusyEmail] = useState(false)
  const [busyTest, setBusyTest] = useState(false)

  const load = useCallback(async () => {
    try {
      const d = await lmApi<LmSettings>('/api/lm/settings')
      setSettings(d)
      setAlertPercent(String(d.alertPercent))
      setAdminEmail(d.adminEmail)
      setBrandLink(d.brandLink)
      if (d.email) {
        setEmailInfo(d.email)
        setSmtpUser(d.email.smtpUser)
        setSmtpHost(d.email.smtpHost)
        setSmtpPort(String(d.email.smtpPort))
      }
    } catch {
      /* تجاهل */
    }
  }, [])

  const loadLogs = useCallback(async () => {
    try {
      const d = await lmApi<{ logs: LmEmailLog[] }>('/api/lm/email')
      setEmailLogs(d.logs ?? [])
    } catch {
      /* تجاهل */
    }
  }, [])

  useEffect(() => {
    void load()
    void loadLogs()
  }, [load, loadLogs])

  const saveGeneral = async () => {
    setBusyGeneral(true)
    try {
      await lmApi('/api/lm/settings', {
        method: 'PUT',
        body: JSON.stringify({ alertPercent: Number(alertPercent), adminEmail, brandLink }),
      })
      toast({ title: 'تم حفظ الإعدادات ✅' })
      onChanged()
      void load()
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : 'خطأ', variant: 'destructive' })
    } finally {
      setBusyGeneral(false)
    }
  }

  const saveEmail = async () => {
    setBusyEmail(true)
    try {
      await lmApi('/api/lm/settings', {
        method: 'PUT',
        body: JSON.stringify({
          email: {
            smtpUser,
            smtpHost,
            smtpPort: Number(smtpPort) || 465,
            // سيب الباسورد فاضي = إبقاء الحالي (مетоش بيرجع أبدًا للواجهة)
            ...(smtpPass ? { smtpPass } : {}),
          },
        }),
      })
      toast({ title: 'تم حفظ إعدادات البريد ✅' })
      setSmtpPass('')
      onChanged()
      await load()
      void loadLogs()
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : 'خطأ', variant: 'destructive' })
    } finally {
      setBusyEmail(false)
    }
  }

  const sendTest = async () => {
    setBusyTest(true)
    try {
      const r = await lmApi<{ status: string; error?: string }>('/api/lm/email', {
        method: 'POST',
        body: JSON.stringify({ action: 'test' }),
      })
      if (r.status === 'sent') toast({ title: '🧪 الإيميل التجريبي اتبعت — افتح بريد الإدارة وشوفه!' })
      else if (r.status === 'simulated')
        toast({ title: 'وضع المحاكاة: اكتب بريد جوجل + App Password واحفظ الأول', variant: 'destructive' })
      else toast({ title: `فشل الإرسال: ${r.error ?? 'خطأ غير معروف'}`, variant: 'destructive' })
      void loadLogs()
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : 'خطأ', variant: 'destructive' })
    } finally {
      setBusyTest(false)
    }
  }

  const savePassword = async () => {
    if (!currentPassword || !newPassword)
      return toast({ title: 'اكتب كلمة المرور الحالية والجديدة', variant: 'destructive' })
    if (newPassword !== confirmPassword)
      return toast({ title: 'كلمة المرور الجديدة وتأكيدها غير متطابقين', variant: 'destructive' })
    setBusyPassword(true)
    try {
      await lmApi('/api/lm/settings', {
        method: 'PUT',
        body: JSON.stringify({ currentPassword, newPassword }),
      })
      toast({ title: 'تم تغيير كلمة المرور 🔒 — سجّل دخول من جديد' })
      onLogout()
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : 'خطأ', variant: 'destructive' })
    } finally {
      setBusyPassword(false)
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-black text-neutral-100">الإعدادات</h1>
        <p className="text-sm text-neutral-400 mt-1">اضبط التنبيهات والأمان وبيانات البراند والبريد الصادر</p>
      </div>

      {settings?.usingDefaultPassword ? (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
          <div className="text-sm">
            <p className="font-bold text-amber-300">لسه بتستخدم كلمة المرور الافتراضية</p>
            <p className="mt-1 text-xs leading-6 text-neutral-400">
              كلمة المرور الحالية موروثة من نظام الشيتات القديم — غيّرها من قسم «كلمة المرور» تحت لحماية لوحتك.
            </p>
          </div>
        </div>
      ) : null}

      {/* التنبيهات والبراند */}
      <Card className="border-neutral-800 bg-neutral-900/50">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base font-extrabold text-neutral-200">
            <Percent className="h-4 w-4 text-ax-accent" /> التنبيهات وبيانات البراند
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label className="text-xs">نسبة التنبيه قبل الانتهاء (%)</Label>
              <Input
                type="number"
                min={5}
                max={90}
                dir="ltr"
                className="bg-neutral-950 border-neutral-800 text-left"
                value={alertPercent}
                onChange={(e) => setAlertPercent(e.target.value)}
              />
              <p className="text-[10px] leading-4 text-neutral-400">
                التنبيه يظهر قبل الانتهاء بهذه النسبة من إجمالي المدة (20% مثلًا = ترخيص سنة ينبّه آخر ~73 يوم)
              </p>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">بريد الإدارة</Label>
              <Input
                dir="ltr"
                className="bg-neutral-950 border-neutral-800 text-left"
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
              />
              <p className="text-[10px] leading-4 text-neutral-400">
                كل الإيميلات بتتبعت لبريد الإدارة + بريد العميل (لو مسجّل) — زي الشيت القديم
              </p>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">روابط الإيميلات (رسمية ثابتة)</Label>
              <Input
                dir="ltr"
                className="bg-neutral-950 border-neutral-800 text-left opacity-60"
                value="https://axentro.site/"
                readOnly
              />
              <p className="text-[10px] leading-4 text-neutral-400">
                زر الإيميل يفتح axentro.site — وصورة الـ QR تفتح axentro.site/links.html (مربوطة بالروابط الرسمية)
              </p>
            </div>
          </div>
          <Button
            onClick={() => void saveGeneral()}
            disabled={busyGeneral}
            className="bg-ax-accent text-ax-btn-text hover:bg-ax-accent-dark font-bold"
          >
            {busyGeneral ? <Loader2 className="h-4 w-4 animate-spin" /> : 'حفظ الإعدادات'}
          </Button>
        </CardContent>
      </Card>

      {/* البريد الصادر — نفس إيميلات الشيت القديم */}
      <Card className="border-neutral-800 bg-neutral-900/50">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base font-extrabold text-neutral-200">
            <Mail className="h-4 w-4 text-ax-accent" /> البريد الإلكتروني (الإرسال التلقائي)
            {emailInfo?.configured ? (
              <Badge variant="outline" className="border-emerald-500/40 text-emerald-400">
                مفعّل ✅
              </Badge>
            ) : (
              <Badge variant="outline" className="border-amber-500/40 text-amber-400">
                وضع المحاكاة
              </Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-xl border border-ax-accent/20 bg-ax-accent/5 px-4 py-3 text-xs leading-6 text-neutral-300">
            <p className="font-bold text-ax-accent">إزاي تفعّل الإيميلات؟ (مرة واحدة بس)</p>
            <p className="mt-1">
              1️⃣ افتح{' '}
              <a
                href="https://myaccount.google.com/security"
                target="_blank"
                rel="noreferrer"
                className="font-bold text-ax-accent underline"
                dir="ltr"
              >
                myaccount.google.com/security
              </a>{' '}
              وفعّل «التحقق بخطوتين» لو مش مفعّل.
              <br />
              2️⃣ افتح{' '}
              <a
                href="https://myaccount.google.com/apppasswords"
                target="_blank"
                rel="noreferrer"
                className="font-bold text-ax-accent underline"
                dir="ltr"
              >
                myaccount.google.com/apppasswords
              </a>{' '}
              → اعمل App Password جديد باسم Axentro وانسخ الرمز (16 حرف).
              <br />
              3️⃣ اكتب بريد جوجل + الرمز هنا → «حفظ إعدادات البريد» → دوس «إرسال إيميل تجريبي» تتأكد.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label className="text-xs">بريد جوجل المُرسِل (Gmail)</Label>
              <Input
                dir="ltr"
                className="bg-neutral-950 border-neutral-800 text-left"
                placeholder="axentroofficial@gmail.com"
                value={smtpUser}
                onChange={(e) => setSmtpUser(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">
                App Password{' '}
                {emailInfo?.configured ? (
                  <span className="text-emerald-400 font-normal">(محفوظ — اكتب جديد لو عايز تغيّره)</span>
                ) : (
                  <span className="text-amber-400 font-normal">(مطلوب للتفعيل)</span>
                )}
              </Label>
              <SecretInput
                dir="ltr"
                autoComplete="off"
                className="bg-neutral-950 border-neutral-800 text-left"
                placeholder="16 حرف من حساب جوجل"
                value={smtpPass}
                onChange={(e) => setSmtpPass(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">سيرفر SMTP</Label>
                <Input
                  dir="ltr"
                  className="bg-neutral-950 border-neutral-800 text-left"
                  value={smtpHost}
                  onChange={(e) => setSmtpHost(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">البورت</Label>
                <Input
                  type="number"
                  dir="ltr"
                  className="bg-neutral-950 border-neutral-800 text-left"
                  value={smtpPort}
                  onChange={(e) => setSmtpPort(e.target.value)}
                />
              </div>
            </div>
          </div>

          <p className="text-[11px] leading-5 text-neutral-400">
            App Password بيتخزن <span className="font-bold text-neutral-300">مشفّر بالكامل (AES-256)</span> وعمرو ما
            يرجع يظهر تاني. الإيميلات بتتبعت من بريدك بنفس شكل الشيت القديم: ترويسة AXENTRO® سوداء + جدول التفاصيل +
            QR «Scan Me &gt; Click On Me».
          </p>

          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() => void saveEmail()}
              disabled={busyEmail}
              className="bg-ax-accent text-ax-btn-text hover:bg-ax-accent-dark font-bold"
            >
              {busyEmail ? <Loader2 className="h-4 w-4 animate-spin" /> : 'حفظ إعدادات البريد'}
            </Button>
            <Button
              onClick={() => void sendTest()}
              disabled={busyTest}
              variant="outline"
              className="border-neutral-700 text-neutral-200 hover:bg-neutral-800"
            >
              {busyTest ? <Loader2 className="h-4 w-4 animate-spin" /> : <SendHorizonal className="h-4 w-4" />}
              إرسال إيميل تجريبي
            </Button>
          </div>

          {/* سجل الإيميلات */}
          <div className="space-y-2">
            <p className="text-xs font-extrabold text-neutral-300">سجل الإيميلات (آخر 25)</p>
            {emailLogs.length === 0 ? (
              <p className="rounded-xl border border-neutral-800 bg-neutral-950 px-4 py-3 text-xs text-neutral-400">
                لسه مفيش إيميلات — أول ترخيص جديد هيسجّل هنا 📧
              </p>
            ) : (
              <div className="max-h-72 space-y-1.5 overflow-y-auto nice-scroll pr-1">
                {emailLogs.map((l) => (
                  <div
                    key={l.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-neutral-800 bg-neutral-950 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-neutral-200" dir="ltr">
                        {l.subject}
                      </p>
                      <p className="text-[10px] text-neutral-400" dir="ltr">
                        إلى {l.toEmail}
                        {l.clientName ? ` · ${l.clientName}` : ''}
                      </p>
                      {l.error ? (
                        <p className="truncate text-[10px] text-red-400" dir="ltr">
                          {l.error}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge
                        variant="outline"
                        className={
                          l.status === 'sent'
                            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                            : l.status === 'failed'
                              ? 'border-red-500/30 bg-red-500/10 text-red-400'
                              : 'border-amber-500/30 bg-amber-500/10 text-amber-400'
                        }
                      >
                        {l.statusLabel}
                      </Badge>
                      <span className="text-[10px] text-neutral-500 tnum">{fmtDT(l.createdAt)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* كلمة المرور */}
      <Card className="border-neutral-800 bg-neutral-900/50">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base font-extrabold text-neutral-200">
            <LockKeyhole className="h-4 w-4 text-ax-accent" /> كلمة مرور المدير
            {settings?.usingDefaultPassword ? (
              <Badge variant="outline" className="border-amber-500/40 text-amber-400">
                افتراضية
              </Badge>
            ) : (
              <Badge variant="outline" className="border-emerald-500/40 text-emerald-400">
                مخصصة
              </Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label className="text-xs">كلمة المرور الحالية</Label>
              <SecretInput
                dir="ltr"
                autoComplete="current-password"
                className="bg-neutral-950 border-neutral-800 text-left"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">الجديدة (10 أحرف على الأقل، حروف وأرقام)</Label>
              <SecretInput
                dir="ltr"
                autoComplete="new-password"
                className="bg-neutral-950 border-neutral-800 text-left"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">تأكيد الجديدة</Label>
              <SecretInput
                dir="ltr"
                autoComplete="new-password"
                className="bg-neutral-950 border-neutral-800 text-left"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>
          </div>
          <p className="text-[11px] text-neutral-400">
            كلمة المرور محفوظة مشفّرة (scrypt) — مش زي الشيت القديم اللي كانت مكتوبة نص صريح في الكود.
          </p>
          <Button
            onClick={() => void savePassword()}
            disabled={busyPassword}
            variant="outline"
            className="border-neutral-700 text-neutral-200 hover:bg-neutral-800"
          >
            {busyPassword ? <Loader2 className="h-4 w-4 animate-spin" /> : 'تغيير كلمة المرور'}
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
