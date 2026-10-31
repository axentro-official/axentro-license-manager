'use client'

// ============================================================
// AXENTRO® License Manager — الواجهة الرئيسية
// لوحة مالك Axentro لإدارة تراخيص كل المشاريع
// الهوية من الموقع الرسمي: #0a0a0c + ليموني #9fff00 + Outfit
// ============================================================

import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import {
  BellRing,
  KeyRound,
  LayoutDashboard,
  Loader2,
  LogOut,
  ShieldCheck,
  FolderKanban,
  Settings,
  TerminalSquare,
} from 'lucide-react'
import { lmApi } from './lm-shared'
import AxentroFooter from '@/components/axentro/footer'
import Wordmark from '@/components/axentro/wordmark'
import OverviewSection from './overview-section'
import LicensesSection from './licenses-section'
import ProjectsSection from './projects-section'
import AlertsSection from './alerts-section'
import ApiDocsSection from './api-docs-section'
import SettingsSection from './settings-section'

type Tab = 'overview' | 'licenses' | 'projects' | 'alerts' | 'api' | 'settings'

const NAV: Array<{ id: Tab; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'الرئيسية', icon: LayoutDashboard },
  { id: 'licenses', label: 'التراخيص', icon: KeyRound },
  { id: 'projects', label: 'المشاريع', icon: FolderKanban },
  { id: 'alerts', label: 'التنبيهات', icon: BellRing },
  { id: 'api', label: 'رابط التحقق API', icon: TerminalSquare },
  { id: 'settings', label: 'الإعدادات', icon: Settings },
]

export default function LicenseManagerView() {
  const [authed, setAuthed] = useState<boolean | null>(null)
  const [tab, setTab] = useState<Tab>('overview')
  const [refreshKey, setRefreshKey] = useState(0)

  // فحص الجلسة عند التحميل
  useEffect(() => {
    lmApi<{ authed: boolean }>('/api/lm/session')
      .then((d) => setAuthed(d.authed))
      .catch(() => setAuthed(false))
  }, [])

  const logout = useCallback(async () => {
    try {
      await lmApi('/api/lm/session', { method: 'DELETE' })
    } catch {
      /* تجاهل */
    }
    setAuthed(false)
  }, [])

  if (authed === null) {
    return (
      <div className="ax-glow flex min-h-screen flex-col items-center justify-center bg-ax-black text-neutral-100">
        <div className="mb-6 text-center">
          <Wordmark textSize="text-3xl" iconSize="h-8 w-8" />
          <p className="mt-2 text-sm text-neutral-500">لوحة إدارة التراخيص</p>
        </div>
        <Loader2 className="h-6 w-6 animate-spin text-ax-accent/70" />
      </div>
    )
  }

  if (!authed) {
    return <LoginView onLogin={() => setAuthed(true)} />
  }

  return (
    <div className="ax-shell flex min-h-screen flex-col bg-ax-black text-neutral-100">
      <div className="flex flex-1">
        {/* ===== الشريط الجانبي (يمين في RTL) ===== */}
        <aside className="hidden w-64 shrink-0 flex-col border-l border-white/10 bg-white/[0.04] lg:flex">
          <div className="border-b border-white/10 px-5 py-6">
            <Wordmark />
            <p className="mt-2 text-xs text-neutral-500">لوحة إدارة التراخيص — كل المشاريع</p>
          </div>
          <nav className="flex-1 space-y-1 p-3">
            {NAV.map((item) => {
              const Icon = item.icon
              const active = tab === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex w-full items-center gap-3 rounded-full px-4 py-2.5 text-sm font-bold transition-colors ${
                    active
                      ? 'bg-ax-accent text-ax-btn-text'
                      : 'text-neutral-400 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Icon className="h-[18px] w-[18px]" />
                  {item.label}
                </button>
              )
            })}
          </nav>
          <div className="border-t border-white/10 p-4">
            <Button
              variant="ghost"
              size="sm"
              className="w-full justify-start text-neutral-500 hover:text-red-400"
              onClick={() => void logout()}
            >
              <LogOut className="h-4 w-4" /> تسجيل الخروج
            </Button>
          </div>
        </aside>

        {/* ===== المحتوى ===== */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* هيدر موبايل */}
          <header className="sticky top-0 z-30 border-b border-white/10 bg-ax-black/80 backdrop-blur-lg lg:hidden">
            <div className="flex h-14 items-center justify-between px-4">
              <Wordmark textSize="text-lg" iconSize="h-5 w-5" />
              <Button
                variant="ghost"
                size="icon"
                className="text-neutral-400"
                onClick={() => void logout()}
                aria-label="تسجيل الخروج"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
            <nav className="nice-scroll flex gap-1 overflow-x-auto px-3 pb-2">
              {NAV.map((item) => {
                const active = tab === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                      active ? 'bg-ax-accent text-ax-btn-text' : 'bg-white/5 text-neutral-400'
                    }`}
                  >
                    {item.label}
                  </button>
                )
              })}
            </nav>
          </header>

          <main className="flex-1 p-4 sm:p-6 lg:p-8">
            <div className="mx-auto w-full max-w-6xl">
              {tab === 'overview' && <OverviewSection refreshKey={refreshKey} onGoTab={setTab} />}
              {tab === 'licenses' && <LicensesSection refreshKey={refreshKey} />}
              {tab === 'projects' && <ProjectsSection refreshKey={refreshKey} />}
              {tab === 'alerts' && <AlertsSection refreshKey={refreshKey} />}
              {tab === 'api' && <ApiDocsSection />}
              {tab === 'settings' && (
                <SettingsSection
                  onChanged={() => setRefreshKey((k) => k + 1)}
                  onLogout={() => void logout()}
                />
              )}
            </div>
          </main>

          {/* الفوتر الرسمي الموحد — بدون QR (اللوحة ملكك) */}
          <AxentroFooter />
        </div>
      </div>
    </div>
  )
}

// ============================================================
// شاشة تسجيل الدخول — محمية ومقيدة المحاولات
// ============================================================
function LoginView({ onLogin }: { onLogin: () => void }) {
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const login = async () => {
    if (!password.trim() || busy) return
    setBusy(true)
    setError('')
    try {
      await lmApi('/api/lm/session', {
        method: 'POST',
        body: JSON.stringify({ password: password.trim() }),
      })
      onLogin()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'خطأ غير متوقع')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="ax-glow flex min-h-screen flex-col bg-ax-black text-neutral-100">
      <main className="flex flex-1 items-center justify-center p-4">
        <div className="w-full max-w-sm">
          <div className="mb-8 text-center">
            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-ax-accent/25 bg-ax-accent/5">
              <ShieldCheck className="h-8 w-8 text-ax-accent" />
            </div>
            <Wordmark textSize="text-3xl" iconSize="h-8 w-8" />
            <p className="mt-2 text-sm text-neutral-400">لوحة إدارة تراخيص كل المشاريع</p>
            <p className="mt-1 text-xs text-neutral-600">خاص بمالك المنصة — دخول محمي</p>
          </div>

          {/* كارت زجاجي — مطابق لـ --glass-bg / --glass-border في الموقع */}
          <div className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.04] p-6 backdrop-blur">
            <div className="space-y-2">
              <label htmlFor="lm-pass" className="text-sm font-bold text-neutral-200">
                كلمة مرور المدير
              </label>
              <Input
                id="lm-pass"
                type="password"
                dir="ltr"
                autoComplete="current-password"
                className="h-11 border-white/10 bg-black/40 text-center text-lg tracking-widest"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && void login()}
                autoFocus
              />
              {error ? <p className="text-xs font-bold text-red-400">{error}</p> : null}
            </div>
            <Button
              className="ax-cta-shadow h-11 w-full bg-ax-accent font-bold text-ax-btn-text hover:bg-ax-accent-dark"
              onClick={() => void login()}
              disabled={busy || !password.trim()}
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {busy ? 'جارٍ التحقق…' : 'دخول'}
            </Button>
            <p className="text-center text-[11px] leading-5 text-neutral-600">
              محمي بكلمة مرور مشفّرة وتقييد المحاولات — الجلسة صالحة 7 أيام
            </p>
          </div>
        </div>
      </main>
      <AxentroFooter />
    </div>
  )
}

// غلاف تحميل صغير (يُستخدم داخل الأقسام)
export function SectionSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-14 w-full rounded-xl bg-white/5" />
      ))}
    </div>
  )
}
