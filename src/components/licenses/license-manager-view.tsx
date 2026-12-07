'use client'

// AXENTRO® License Manager — الواجهة الرئيسية
// لوحة مالك Axentro لإدارة تراخيص كل المشاريع
// الهوية من الموقع الرسمي: #0a0a0c + ليموني #9fff00 + Outfit
// التنقل: هيدر علوي على الشاشات الكبيرة + قائمة جانبية منزلقة للموبايل

import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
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
} from '@/components/ui/alert-dialog'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import {
  BellRing,
  ChevronLeft,
  FolderKanban,
  KeyRound,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  ShieldCheck,
  Settings,
  TerminalSquare,
} from 'lucide-react'
import { lmApi } from './lm-shared'
import AxentroFooter from '@/components/axentro/footer'
import Wordmark from '@/components/axentro/wordmark'
import { SecretInput } from '@/components/axentro/secret-input'
import OverviewSection from './overview-section'
import LicensesSection from './licenses-section'
import LicenseDetailsView from './license-details-view'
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
  const [detailId, setDetailId] = useState<string | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [logoutOpen, setLogoutOpen] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)
  const [licStatus, setLicStatus] = useState('all')
  const [licProject, setLicProject] = useState('all')

  // فحص الجلسة عند التحميل
  useEffect(() => {
    lmApi<{ authed: boolean }>('/api/lm/session')
      .then((d) => setAuthed(d.authed))
      .catch(() => setAuthed(false))
  }, [])

  const doLogout = useCallback(async () => {
    setLogoutOpen(false)
    setMenuOpen(false)
    try {
      await lmApi('/api/lm/session', { method: 'DELETE' })
    } catch {
      /* تجاهل */
    }
    setAuthed(false)
  }, [])

  const goTab = useCallback((t: Tab) => {
    setLicStatus('all')
    setLicProject('all')
    setTab(t)
    setDetailId(null)
    setMenuOpen(false)
  }, [])

  const goFiltered = useCallback((t: 'licenses' | 'alerts', status = 'all', projectId = 'all') => {
    setLicStatus(status)
    setLicProject(projectId)
    setTab(t)
    setDetailId(null)
    setMenuOpen(false)
    try {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch {
      window.scrollTo(0, 0)
    }
  }, [])

  const openDetails = useCallback((id: string) => {
    setDetailId(id)
    // رجوع لأعلى الصفحة عشان التفاصيل تفتح من فوق زي صفحة مستقلة
    try {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch {
      window.scrollTo(0, 0)
    }
  }, [])

  const bumpRefresh = useCallback(() => setRefreshKey((k) => k + 1), [])

  if (authed === null) {
    return (
      <div className="ax-glow flex min-h-screen flex-col items-center justify-center bg-ax-black text-neutral-100">
        <div className="mb-6 text-center">
          <Wordmark textSize="text-3xl" iconSize="h-8 w-8" />
          <p className="mt-2 text-sm text-neutral-400">لوحة إدارة التراخيص</p>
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
      {/* ===== الهيدر العلوي الموحد (كل الشاشات) ===== */}
      <header className="safe-pt sticky top-0 z-40 border-b border-white/10 bg-ax-black/85 backdrop-blur-lg">
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center gap-2 px-3 sm:px-6">
          <button
            type="button"
            onClick={() => goTab('overview')}
            className="flex shrink-0 items-center outline-none focus-visible:ring-2 focus-visible:ring-ax-accent/60"
            aria-label="الرئيسية"
          >
            <Wordmark textSize="text-lg sm:text-xl" iconSize="h-5 w-5 sm:h-6 sm:w-6" />
          </button>
          <span className="hidden border-s border-white/10 ps-3 text-[11px] leading-4 text-neutral-500 xl:block">
            لوحة إدارة
            <br className="hidden lg:block" /> التراخيص
          </span>

          {/* تنقل سطح المكتب والتابلت — md وأعلى */}
          <nav
            className="nice-scroll mx-auto hidden items-center gap-1 overflow-x-auto lg:flex"
            aria-label="أقسام اللوحة"
          >
            {NAV.map((item) => {
              const Icon = item.icon
              const active = tab === item.id && !detailId
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => goTab(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-xs font-bold transition-colors lg:text-sm ${
                    active
                      ? 'bg-ax-accent text-ax-btn-text'
                      : 'text-neutral-400 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </button>
              )
            })}
          </nav>

          <div className="ms-auto flex items-center gap-1 lg:ms-0">
            <Button
              variant="ghost"
              size="icon"
              className="text-neutral-400 hover:text-red-400"
              onClick={() => setLogoutOpen(true)}
              aria-label="تسجيل الخروج"
              title="تسجيل الخروج"
            >
              <LogOut className="h-4 w-4" />
            </Button>
            {/* زر القائمة — موبايل فقط */}
            <Button
              variant="ghost"
              size="icon"
              className="text-neutral-400 lg:hidden"
              onClick={() => setMenuOpen(true)}
              aria-label="فتح القائمة"
              aria-expanded={menuOpen}
            >
              <Menu className="h-5 w-5" />
            </Button>
          </div>
        </div>
      </header>

      {/* ===== القائمة الجانبية — موبايل فقط ===== */}
      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent
          side="right"
          aria-describedby={undefined}
          className="flex w-[84%] max-w-xs flex-col border-white/10 bg-neutral-950 p-0 text-neutral-100"
        >
          <SheetHeader className="safe-pt border-b border-white/10 p-5 pb-4 text-right">
            <SheetTitle asChild>
              <div>
                <Wordmark textSize="text-xl" iconSize="h-6 w-6" />
              </div>
            </SheetTitle>
            <SheetDescription className="mt-1 text-xs text-neutral-400">
              لوحة إدارة التراخيص — كل المشاريع
            </SheetDescription>
          </SheetHeader>

          <nav className="nice-scroll flex-1 space-y-1 overflow-y-auto p-3" aria-label="قائمة الموبايل">
            {NAV.map((item) => {
              const Icon = item.icon
              const active = tab === item.id && !detailId
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => goTab(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-bold transition-colors ${
                    active
                      ? 'bg-ax-accent text-ax-btn-text'
                      : 'text-neutral-400 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Icon className="h-[18px] w-[18px]" />
                  <span className="flex-1 text-right">{item.label}</span>
                  <ChevronLeft className="h-4 w-4 opacity-40" />
                </button>
              )
            })}
          </nav>

          <div className="safe-pb border-t border-white/10 p-4">
            <Button
              variant="outline"
              className="w-full border-red-500/30 text-red-400 hover:bg-red-500/10"
              onClick={() => setLogoutOpen(true)}
            >
              <LogOut className="h-4 w-4" /> تسجيل الخروج
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* ===== تأكيد تسجيل الخروج ===== */}
      <AlertDialog open={logoutOpen} onOpenChange={setLogoutOpen}>
        <AlertDialogContent className="border-neutral-800 bg-neutral-900 text-neutral-100">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <LogOut className="h-5 w-5 text-ax-accent" /> تسجيل الخروج من اللوحة؟
            </AlertDialogTitle>
            <AlertDialogDescription className="leading-6 text-neutral-400">
              هتخرج من لوحة إدارة التراخيص، وهتحتاج تكتب كلمة المرور من جديد للدخول. متأكد إنك عايز
              تخرج؟
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-neutral-700 bg-transparent text-neutral-300 hover:bg-neutral-800 hover:text-neutral-100">
              لا — بقاء
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-500 font-bold text-white hover:bg-red-500/90"
              onClick={() => void doLogout()}
            >
              نعم — خروج
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ===== المحتوى ===== */}
      <main className="flex-1 px-3 pb-8 pt-4 sm:px-6 sm:pt-6 lg:px-8">
        <div className="mx-auto w-full max-w-6xl">
          {detailId ? (
            <LicenseDetailsView id={detailId} onBack={() => setDetailId(null)} onChanged={bumpRefresh} />
          ) : (
            <>
              {tab === 'overview' && <OverviewSection refreshKey={refreshKey} onGoTab={goFiltered} />}
              {tab === 'licenses' && (
                <LicensesSection
                  key={`${licStatus}-${licProject}`}
                  refreshKey={refreshKey}
                  onOpenDetails={openDetails}
                  initialStatus={licStatus}
                  initialProject={licProject}
                />
              )}
              {tab === 'projects' && <ProjectsSection refreshKey={refreshKey} />}
              {tab === 'alerts' && <AlertsSection refreshKey={refreshKey} />}
              {tab === 'api' && <ApiDocsSection />}
              {tab === 'settings' && <SettingsSection onChanged={bumpRefresh} onLogout={() => setLogoutOpen(true)} />}
            </>
          )}
        </div>
      </main>

      {/* الفوتر الرسمي الموحد — بدون QR (اللوحة ملكك) */}
      <AxentroFooter />
    </div>
  )
}

// شاشة تسجيل الدخول — محمية ومقيدة المحاولات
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
            <p className="mt-1 text-xs text-neutral-400">خاص بمالك المنصة — دخول محمي</p>
          </div>

          {/* كارت زجاجي — مطابق لـ --glass-bg / --glass-border في الموقع */}
          <div className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.04] p-6 backdrop-blur">
            <div className="space-y-2">
              <label htmlFor="lm-pass" className="text-sm font-bold text-neutral-200">
                كلمة مرور المدير
              </label>
              <SecretInput
                id="lm-pass"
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
            <p className="text-center text-[11px] leading-5 text-neutral-400">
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
