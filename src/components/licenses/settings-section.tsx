'use client'

// ============================================================
// لوحة التراخيص — الإعدادات
// نسبة التنبيه + كلمة المرور + بيانات البراند
// ============================================================

import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Loader2, LockKeyhole, Percent, ShieldAlert } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { SecretInput } from '@/components/axentro/secret-input'
import { lmApi } from './lm-shared'

interface LmSettings {
  alertPercent: number
  adminEmail: string
  brandLink: string
  usingDefaultPassword: boolean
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

  const load = useCallback(async () => {
    try {
      const d = await lmApi<LmSettings>('/api/lm/settings')
      setSettings(d)
      setAlertPercent(String(d.alertPercent))
      setAdminEmail(d.adminEmail)
      setBrandLink(d.brandLink)
    } catch {
      /* تجاهل */
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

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
        <p className="text-sm text-neutral-400 mt-1">اضبط التنبيهات والأمان وبيانات البراند</p>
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
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">رابط البراند</Label>
              <Input
                dir="ltr"
                className="bg-neutral-950 border-neutral-800 text-left"
                value={brandLink}
                onChange={(e) => setBrandLink(e.target.value)}
              />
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
              <Label className="text-xs">الجديدة (6 أحرف على الأقل)</Label>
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
