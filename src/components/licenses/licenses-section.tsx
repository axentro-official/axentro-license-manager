'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Ban,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  Fingerprint,
  KeyRound,
  MoreHorizontal,
  PanelLeftOpen,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import {
  CopyBtn,
  deviceLine,
  fmtDT,
  leftText,
  lmApi,
  locationLine,
  StatusBadge,
  type LmLicense,
  type LmProject,
} from './lm-shared'
import { MaskedKey } from './masked-key'
import { CreateLicenseDialog, DeleteLicenseDialog, RenewDialog } from './license-dialogs'
import LicenseQuickView from './license-quick-view'

interface ListResponse {
  items: LmLicense[]
  total: number
  page: number
  pageSize: number
}

export default function LicensesSection({
  refreshKey,
  onOpenDetails,
  initialStatus = 'all',
  initialProject = 'all',
}: {
  refreshKey: number
  onOpenDetails: (id: string) => void
  initialStatus?: string
  initialProject?: string
}) {
  const { toast } = useToast()
  const [items, setItems] = useState<LmLicense[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [projects, setProjects] = useState<LmProject[]>([])

  const [q, setQ] = useState('')
  const [status, setStatus] = useState(initialStatus)
  const [projectId, setProjectId] = useState(initialProject)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const [createOpen, setCreateOpen] = useState(false)
  const [renewTarget, setRenewTarget] = useState<LmLicense | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<LmLicense | null>(null)
  const [quickTarget, setQuickTarget] = useState<LmLicense | null>(null)
  const [pageSize, setPageSize] = useState(20)

  const copyKey = async (l: LmLicense) => {
    try {
      await navigator.clipboard.writeText(l.key)
      toast({ title: 'تم نسخ المفتاح' })
    } catch {
      toast({ title: 'تعذر النسخ', variant: 'destructive' })
    }
  }

  const openQuick = (l: LmLicense) => setQuickTarget(l)
  const rowClick = (e: React.MouseEvent, l: LmLicense) => {
    if ((e.target as HTMLElement).closest('button,a,input,[role="menuitem"]')) return
    openQuick(l)
  }

  const load = useCallback(
    async (query: string, st: string, proj: string, pg: number) => {
      try {
        const sp = new URLSearchParams()
        if (query.trim()) sp.set('q', query.trim())
        if (st !== 'all') sp.set('status', st)
        if (proj !== 'all') sp.set('projectId', proj)
        sp.set('page', String(pg))
        sp.set('pageSize', String(pageSize))
        const d = await lmApi<ListResponse>(`/api/lm/licenses?${sp.toString()}`)
        setItems(d.items)
        setTotal(d.total)
      } catch {
        /* تجاهل */
      } finally {
        setLoading(false)
      }
    },
    [pageSize]
  )

  const loadProjects = useCallback(async () => {
    try {
      const d = await lmApi<{ projects: LmProject[] }>('/api/lm/projects')
      setProjects(d.projects)
    } catch {
      /* تجاهل */
    }
  }, [])

  useEffect(() => {
    void loadProjects()
  }, [loadProjects, refreshKey])

  useEffect(() => {
    setLoading(true)
    void load(q, status, projectId, page)
  }, [load, q, status, projectId, page, refreshKey])

  const onSearch = (v: string) => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      setPage(1)
      setQ(v)
    }, 350)
  }

  const toggleStatus = async (l: LmLicense, action: 'suspend' | 'activate') => {
    try {
      await lmApi(`/api/lm/licenses/${l.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ action }),
      })
      toast({ title: action === 'suspend' ? 'تم إيقاف الترخيص' : 'تم تفعيل الترخيص' })
      void load(q, status, projectId, page)
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : 'خطأ', variant: 'destructive' })
    }
  }

  const reload = () => {
    void loadProjects()
    void load(q, status, projectId, page)
  }

  const pages = Math.max(1, Math.ceil(total / pageSize))

  const statusLabel = {
    all: 'كل الحالات',
    Active: 'نشط',
    Suspended: 'موقوف',
    Expired: 'منتهي',
    lifetime: 'مدى الحياة',
  } as const

  return (
    <div className="space-y-5">
      {/* الهيدر */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-neutral-100 sm:text-2xl">التراخيص</h1>
          <p className="mt-1 text-sm text-neutral-400">
            {total} ترخيص — مفاتيح موحدة باسم Axentro مع قفل بصمة الجهاز
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            className="bg-ax-accent font-bold text-ax-btn-text hover:bg-ax-accent-dark"
            onClick={() => setCreateOpen(true)}
          >
            <Plus className="h-4 w-4" /> ترخيص جديد
          </Button>
          <a href="/api/lm/licenses/export" download>
            <Button
              size="sm"
              variant="outline"
              className="border-neutral-700 text-neutral-300 hover:bg-neutral-800"
            >
              <Download className="h-4 w-4" /> تصدير CSV
            </Button>
          </a>
        </div>
      </div>

      {/* الفلاتر */}
      <div className="flex flex-wrap items-center gap-2">
        <Input
          placeholder="بحث بالمفتاح / اسم العميل / البريد…"
          className="h-9 w-full bg-neutral-900/70 border-neutral-800 sm:w-64"
          onChange={(e) => onSearch(e.target.value)}
        />
        <Select
          value={status}
          onValueChange={(v) => {
            setPage(1)
            setStatus(v)
          }}
        >
          <SelectTrigger className="h-9 min-w-0 flex-1 bg-neutral-900/70 border-neutral-800 sm:w-36 sm:flex-none">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="border-neutral-800 bg-neutral-900 text-neutral-100">
            {Object.entries(statusLabel).map(([k, v]) => (
              <SelectItem key={k} value={k}>
                {v}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={projectId}
          onValueChange={(v) => {
            setPage(1)
            setProjectId(v)
          }}
        >
          <SelectTrigger className="h-9 min-w-0 flex-1 bg-neutral-900/70 border-neutral-800 sm:w-48 sm:flex-none">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="border-neutral-800 bg-neutral-900 text-neutral-100">
            <SelectItem value="all">كل المشاريع</SelectItem>
            {projects.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          size="icon"
          variant="ghost"
          className="h-9 w-9 text-neutral-400"
          onClick={reload}
          aria-label="تحديث"
        >
          <RefreshCw className="h-4 w-4" />
        </Button>
      </div>

      {/* الجدول */}
      <Card className="border-neutral-800 bg-neutral-900/50">
        <CardContent className="p-0">
          {loading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-12 rounded-xl bg-neutral-800" />
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="py-14 text-center">
              <KeyRound className="mx-auto mb-3 h-10 w-10 text-neutral-400" />
              {total === 0 ? (
                <>
                  <p className="text-sm font-bold text-neutral-400">مفيش تراخيص محفوظة لسه</p>
                  <p className="mt-1 text-xs text-neutral-400">
                    أنشئ أول ترخيص جديد باسم AX- وهتلاقيه هنا على طول
                  </p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    <Button
                      size="sm"
                      className="bg-ax-accent font-bold text-ax-btn-text hover:bg-ax-accent-dark"
                      onClick={() => setCreateOpen(true)}
                    >
                      <Plus className="h-4 w-4" /> ترخيص جديد
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <p className="text-sm text-neutral-400">مفيش تراخيص مطابقة للفلترة الحالية</p>
                  <Button
                    size="sm"
                    className="mt-4 bg-ax-accent font-bold text-ax-btn-text hover:bg-ax-accent-dark"
                    onClick={() => setCreateOpen(true)}
                  >
                    <Plus className="h-4 w-4" /> ترخيص جديد
                  </Button>
                </>
              )}
            </div>
          ) : (
            <>
              {/* ===== جدول سطح المكتب والتابلت ===== */}
              <div className="nice-scroll hidden overflow-x-auto lg:block">
                <table className="w-full min-w-[900px] text-sm">
                  <thead>
                    <tr className="border-b border-neutral-800 text-right text-[11px] text-neutral-400">
                      <th className="px-4 py-3 font-bold">المفتاح</th>
                      <th className="px-4 py-3 font-bold">العميل</th>
                      <th className="px-4 py-3 font-bold">المشروع</th>
                      <th className="px-4 py-3 font-bold">المدة</th>
                      <th className="px-4 py-3 font-bold">الانتهاء</th>
                      <th className="px-4 py-3 font-bold">الحالة</th>
                      <th className="px-4 py-3 font-bold">الجهاز</th>
                      <th className="px-4 py-3 text-center font-bold">إجراءات</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((l) => (
                      <tr
                        key={l.id}
                        onClick={(e) => rowClick(e, l)}
                        className="cursor-pointer border-b border-neutral-900/80 transition-colors hover:bg-neutral-900/60"
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1">
                            <MaskedKey
                              value={l.key}
                              onLabelClick={() => onOpenDetails(l.id)}
                              labelTitle="فتح صفحة التفاصيل"
                              className="text-xs font-bold text-ax-accent hover:text-ax-accent-dark"
                            />
                            <CopyBtn
                              value={l.key}
                              size="icon"
                              className="h-6 w-6 text-neutral-400 hover:text-ax-accent"
                            />
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <p className="max-w-36 truncate font-bold text-neutral-200">{l.clientName}</p>
                          {l.clientEmail ? (
                            <p className="max-w-36 truncate text-[10px] text-neutral-400" dir="ltr">
                              {l.clientEmail}
                            </p>
                          ) : null}
                        </td>
                        <td className="px-4 py-3">
                          <span className="text-xs text-neutral-400">{l.projectName}</span>
                        </td>
                        <td className="px-4 py-3 text-xs text-neutral-400">{l.durationText}</td>
                        <td className="px-4 py-3">
                          <p className="tnum text-xs text-neutral-300">
                            {l.endDate ? fmtDT(l.endDate) : 'مدى الحياة'}
                          </p>
                          {l.status === 'Active' && l.endDate ? (
                            <p className="text-[10px] text-neutral-400">متبقي {leftText(l)}</p>
                          ) : null}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={l.status} alertDue={l.alertDue} />
                        </td>
                        <td className="px-4 py-3">
                          {l.hasDevice ? (
                            <div
                              className="space-y-0.5"
                              title={`البصمة: ${l.lastDevice ?? ''}\nالشاشة: ${l.deviceScreen ?? '—'}\nالمنطقة الزمنية: ${l.deviceTz ?? '—'}\nاللغة: ${l.deviceLang ?? '—'}`}
                            >
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-400">
                                <Fingerprint className="h-3.5 w-3.5" /> مقفول
                              </span>
                              {deviceLine(l) ? (
                                <p className="text-[10px] text-neutral-400">{deviceLine(l)}</p>
                              ) : null}
                              {locationLine(l) ? (
                                <p className="text-[10px] text-neutral-400">{locationLine(l)}</p>
                              ) : null}
                              {l.deviceIp ? (
                                <p className="tnum text-[10px] text-neutral-400" dir="ltr">
                                  {l.deviceIp}
                                </p>
                              ) : null}
                            </div>
                          ) : (
                            <span className="text-[11px] text-neutral-400">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <LicenseActionsMenu
                            l={l}
                            onQuick={() => openQuick(l)}
                            onDetails={() => onOpenDetails(l.id)}
                            onCopy={() => void copyKey(l)}
                            onRenew={() => setRenewTarget(l)}
                            onToggle={(a) => void toggleStatus(l, a)}
                            onDelete={() => setDeleteTarget(l)}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* ===== كروت الموبايل ===== */}
              <div className="grid gap-3 p-3 sm:grid-cols-2 lg:hidden">
                {items.map((l) => (
                  <div key={l.id} className="rounded-2xl border border-neutral-800 bg-neutral-950/60 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <MaskedKey
                        value={l.key}
                        onLabelClick={() => onOpenDetails(l.id)}
                        labelTitle="فتح صفحة التفاصيل"
                        className="text-xs font-bold text-ax-accent"
                      />
                      <div className="flex items-center gap-1">
                        <CopyBtn
                          value={l.key}
                          size="icon"
                          className="h-7 w-7 text-neutral-400 hover:text-ax-accent"
                        />
                        <LicenseActionsMenu
                          l={l}
                          onQuick={() => openQuick(l)}
                          onDetails={() => onOpenDetails(l.id)}
                          onCopy={() => void copyKey(l)}
                          onRenew={() => setRenewTarget(l)}
                          onToggle={(a) => void toggleStatus(l, a)}
                          onDelete={() => setDeleteTarget(l)}
                        />
                      </div>
                    </div>

                    <div className="mt-3 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate font-bold text-neutral-200">{l.clientName}</p>
                        <StatusBadge status={l.status} alertDue={l.alertDue} />
                      </div>
                      {l.clientEmail ? (
                        <p className="truncate text-[10px] text-neutral-400" dir="ltr">
                          {l.clientEmail}
                        </p>
                      ) : null}
                      <p className="text-neutral-400">{l.projectName}</p>
                      <p className="text-neutral-400">
                        {l.durationText}
                        {l.endDate ? (
                          <>
                            {' '}
                            — ينتهي <span className="tnum">{fmtDT(l.endDate)}</span>
                          </>
                        ) : (
                          ' — مدى الحياة'
                        )}
                      </p>
                      {l.hasDevice ? (
                        <p className="text-[11px] text-emerald-400">
                          <Fingerprint className="mr-0.5 inline h-3 w-3" /> مقفول على جهاز
                          {deviceLine(l) ? ` — ${deviceLine(l)}` : ''}
                          {locationLine(l) ? ` — ${locationLine(l)}` : ''}
                        </p>
                      ) : (
                        <p className="text-[11px] text-neutral-500">لم يقفل على جهاز بعد</p>
                      )}
                    </div>

                    <Button
                      size="sm"
                      variant="outline"
                      className="mt-3 w-full border-neutral-700 text-neutral-300 hover:bg-neutral-800"
                      onClick={() => openQuick(l)}
                    >
                      <PanelLeftOpen className="h-4 w-4" /> فتح بطاقة الترخيص
                    </Button>
                  </div>
                ))}
              </div>
            </>
          )}

          {total > 0 ? (
            <Pager
              page={page}
              pages={pages}
              total={total}
              pageSize={pageSize}
              onPage={setPage}
              onPageSize={(n) => {
                setPageSize(n)
                setPage(1)
              }}
            />
          ) : null}
        </CardContent>
      </Card>

      <LicenseQuickView
        license={quickTarget}
        open={!!quickTarget}
        onOpenChange={(v) => !v && setQuickTarget(null)}
        onOpenDetails={(id) => {
          setQuickTarget(null)
          onOpenDetails(id)
        }}
        onRenew={(l) => {
          setQuickTarget(null)
          setRenewTarget(l)
        }}
        onDelete={(l) => {
          setQuickTarget(null)
          setDeleteTarget(l)
        }}
        onChanged={reload}
      />
      <CreateLicenseDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        projects={projects}
        onCreated={reload}
      />
      <RenewDialog
        license={renewTarget}
        open={!!renewTarget}
        onOpenChange={(v) => !v && setRenewTarget(null)}
        onRenewed={reload}
      />
      <DeleteLicenseDialog
        license={deleteTarget}
        open={!!deleteTarget}
        onOpenChange={(v) => !v && setDeleteTarget(null)}
        onDeleted={reload}
      />
    </div>
  )
}

function LicenseActionsMenu({
  l,
  onQuick,
  onDetails,
  onCopy,
  onRenew,
  onToggle,
  onDelete,
}: {
  l: LmLicense
  onQuick: () => void
  onDetails: () => void
  onCopy: () => void
  onRenew: () => void
  onToggle: (a: 'suspend' | 'activate') => void
  onDelete: () => void
}) {
  const item = 'gap-2.5 rounded-lg px-2.5 py-2 text-[13px] focus:bg-white/5'
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          size="icon"
          variant="ghost"
          className="h-8 w-8 rounded-lg text-neutral-400 hover:bg-white/5 hover:text-neutral-100 data-[state=open]:bg-white/10 data-[state=open]:text-ax-accent"
          aria-label="إجراءات الترخيص"
        >
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={6}
        className="w-60 rounded-xl border-white/10 bg-neutral-900/95 p-1.5 text-neutral-200 shadow-2xl shadow-black/50 backdrop-blur"
      >
        <DropdownMenuLabel className="px-2.5 pb-2 pt-1.5">
          <p className="truncate text-sm font-extrabold text-neutral-100">{l.clientName}</p>
          <p className="truncate text-[11px] font-normal text-neutral-500" dir="ltr">
            {l.key.slice(0, 7)}••••
          </p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator className="bg-white/10" />
        <DropdownMenuItem onClick={onQuick} className={item}>
          <PanelLeftOpen className="h-4 w-4 text-ax-accent" /> فتح بطاقة الترخيص
        </DropdownMenuItem>
        <DropdownMenuItem onClick={onDetails} className={item}>
          <ExternalLink className="h-4 w-4 text-neutral-400" /> السجلات وعمليات التحقق
        </DropdownMenuItem>
        <DropdownMenuItem onClick={onCopy} className={item}>
          <Copy className="h-4 w-4 text-neutral-400" /> نسخ المفتاح
        </DropdownMenuItem>
        <DropdownMenuSeparator className="bg-white/10" />
        <DropdownMenuItem onClick={onRenew} disabled={l.durationUnit === 'lifetime'} className={item}>
          <RefreshCw className="h-4 w-4 text-neutral-400" /> تجديد المدة
        </DropdownMenuItem>
        {l.status === 'Active' ? (
          <DropdownMenuItem onClick={() => onToggle('suspend')} className={`${item} text-orange-300 focus:text-orange-200`}>
            <Ban className="h-4 w-4" /> إيقاف مؤقت
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem
            onClick={() => onToggle('activate')}
            className={`${item} text-emerald-300 focus:text-emerald-200`}
            disabled={l.status === 'Expired'}
          >
            <CheckCircle2 className="h-4 w-4" /> إعادة التفعيل
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator className="bg-white/10" />
        <DropdownMenuItem onClick={onDelete} className={`${item} text-red-300 focus:bg-red-500/10 focus:text-red-200`}>
          <Trash2 className="h-4 w-4" /> حذف الترخيص
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function Pager({
  page,
  pages,
  total,
  pageSize,
  onPage,
  onPageSize,
}: {
  page: number
  pages: number
  total: number
  pageSize: number
  onPage: (p: number) => void
  onPageSize: (n: number) => void
}) {
  const from = (page - 1) * pageSize + 1
  const to = Math.min(total, page * pageSize)
  const nums: Array<number | '…'> = []
  for (let p = 1; p <= pages; p++) {
    if (p === 1 || p === pages || Math.abs(p - page) <= 1) nums.push(p)
    else if (nums[nums.length - 1] !== '…') nums.push('…')
  }
  const go = (p: number) => {
    onPage(Math.min(pages, Math.max(1, p)))
    try {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch {
      window.scrollTo(0, 0)
    }
  }
  return (
    <div className="flex flex-col gap-3 border-t border-neutral-800 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-2 text-xs text-neutral-400">
        <span className="tnum">
          عرض {from}–{to} من {total}
        </span>
        <Select value={String(pageSize)} onValueChange={(v) => onPageSize(Number(v))}>
          <SelectTrigger className="h-8 w-[88px] border-neutral-800 bg-neutral-900/70 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="border-neutral-800 bg-neutral-900 text-neutral-100">
            {[10, 20, 50, 100].map((n) => (
              <SelectItem key={n} value={String(n)}>
                {n} / صفحة
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {pages > 1 ? (
        <nav className="flex items-center justify-center gap-1" aria-label="التنقل بين الصفحات">
          <Button
            size="icon"
            variant="ghost"
            className="h-8 w-8 text-neutral-400"
            disabled={page <= 1}
            onClick={() => go(page - 1)}
            aria-label="الصفحة السابقة"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
          {nums.map((n, i) =>
            n === '…' ? (
              <span key={`gap-${i}`} className="px-1 text-xs text-neutral-600">
                …
              </span>
            ) : (
              <Button
                key={n}
                size="sm"
                variant="ghost"
                onClick={() => go(n)}
                aria-current={n === page ? 'page' : undefined}
                className={`h-8 min-w-8 px-2 text-xs tnum ${
                  n === page ? 'bg-ax-accent font-bold text-ax-btn-text hover:bg-ax-accent' : 'text-neutral-400 hover:bg-white/5'
                }`}
              >
                {n}
              </Button>
            )
          )}
          <Button
            size="icon"
            variant="ghost"
            className="h-8 w-8 text-neutral-400"
            disabled={page >= pages}
            onClick={() => go(page + 1)}
            aria-label="الصفحة التالية"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
        </nav>
      ) : null}
    </div>
  )
}
