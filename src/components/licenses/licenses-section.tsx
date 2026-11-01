'use client'

// ============================================================
// لوحة التراخيص — قسم التراخيص (جدول سطح المكتب + كروت موبايل)
// المفتاح: نسخ بضغطة + عين للكشف + فتح صفحة التفاصيل المستقلة
// ============================================================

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
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Ban,
  CheckCircle2,
  Download,
  Eye,
  Fingerprint,
  KeyRound,
  MoreHorizontal,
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

interface ListResponse {
  items: LmLicense[]
  total: number
  page: number
  pageSize: number
}

export default function LicensesSection({
  refreshKey,
  onOpenDetails,
}: {
  refreshKey: number
  onOpenDetails: (id: string) => void
}) {
  const { toast } = useToast()
  const [items, setItems] = useState<LmLicense[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [projects, setProjects] = useState<LmProject[]>([])

  const [q, setQ] = useState('')
  const [status, setStatus] = useState('all')
  const [projectId, setProjectId] = useState('all')
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const [createOpen, setCreateOpen] = useState(false)
  const [renewTarget, setRenewTarget] = useState<LmLicense | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<LmLicense | null>(null)

  const pageSize = 20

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
      toast({ title: action === 'suspend' ? '🛑 تم إيقاف الترخيص' : '✅ تم تفعيل الترخيص' })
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
          <SelectTrigger className="h-9 w-32 bg-neutral-900/70 border-neutral-800">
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
          <SelectTrigger className="h-9 w-48 bg-neutral-900/70 border-neutral-800">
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
              <div className="nice-scroll hidden overflow-x-auto md:block">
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
                        className="border-b border-neutral-900/80 transition-colors hover:bg-neutral-900/60"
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
                            {l.endDate ? fmtDT(l.endDate) : 'غير محدود ♾️'}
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
                                <p className="text-[10px] text-neutral-400">🖥️ {deviceLine(l)}</p>
                              ) : null}
                              {locationLine(l) ? (
                                <p className="text-[10px] text-neutral-400">📍 {locationLine(l)}</p>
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
                            onDetails={() => onOpenDetails(l.id)}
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
              <div className="space-y-3 p-3 md:hidden">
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
                          onDetails={() => onOpenDetails(l.id)}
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
                      <p className="text-neutral-400">📦 {l.projectName}</p>
                      <p className="text-neutral-400">
                        ⏱️ {l.durationText}
                        {l.endDate ? (
                          <>
                            {' '}
                            — ينتهي <span className="tnum">{fmtDT(l.endDate)}</span>
                          </>
                        ) : (
                          ' — غير محدود ♾️'
                        )}
                      </p>
                      {l.hasDevice ? (
                        <p className="text-[11px] text-emerald-400">
                          <Fingerprint className="mr-0.5 inline h-3 w-3" /> مقفول على جهاز
                          {deviceLine(l) ? ` — ${deviceLine(l)}` : ''}
                          {locationLine(l) ? ` — 📍 ${locationLine(l)}` : ''}
                        </p>
                      ) : (
                        <p className="text-[11px] text-neutral-500">لم يقفل على جهاز بعد</p>
                      )}
                    </div>

                    <Button
                      size="sm"
                      variant="outline"
                      className="mt-3 w-full border-neutral-700 text-neutral-300 hover:bg-neutral-800"
                      onClick={() => onOpenDetails(l.id)}
                    >
                      <Eye className="h-4 w-4" /> فتح التفاصيل والسجلات
                    </Button>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* ترقيم الصفحات */}
          {pages > 1 ? (
            <div className="flex items-center justify-between border-t border-neutral-800 px-4 py-3">
              <Button
                size="sm"
                variant="ghost"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="text-neutral-400"
              >
                السابق
              </Button>
              <span className="tnum text-xs text-neutral-400">
                صفحة {page} من {pages}
              </span>
              <Button
                size="sm"
                variant="ghost"
                disabled={page >= pages}
                onClick={() => setPage((p) => p + 1)}
                className="text-neutral-400"
              >
                التالي
              </Button>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* النوافذ */}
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

// ============================================================
// قائمة إجراءات الترخيص — مشتركة بين الجدول والكروت
// ============================================================
function LicenseActionsMenu({
  l,
  onDetails,
  onRenew,
  onToggle,
  onDelete,
}: {
  l: LmLicense
  onDetails: () => void
  onRenew: () => void
  onToggle: (a: 'suspend' | 'activate') => void
  onDelete: () => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="icon" variant="ghost" className="h-8 w-8 text-neutral-400" aria-label="إجراءات">
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="border-neutral-800 bg-neutral-900 text-neutral-200">
        <DropdownMenuItem onClick={onDetails}>
          <Eye className="h-4 w-4" /> التفاصيل والسجل
        </DropdownMenuItem>
        <DropdownMenuItem onClick={onRenew} disabled={l.durationUnit === 'lifetime'}>
          🔄 تجديد
        </DropdownMenuItem>
        <DropdownMenuSeparator className="bg-neutral-800" />
        {l.status === 'Active' ? (
          <DropdownMenuItem onClick={() => onToggle('suspend')} className="text-orange-400">
            <Ban className="h-4 w-4" /> إيقاف
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem
            onClick={() => onToggle('activate')}
            className="text-emerald-400"
            disabled={l.status === 'Expired'}
          >
            <CheckCircle2 className="h-4 w-4" /> تفعيل
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator className="bg-neutral-800" />
        <DropdownMenuItem onClick={onDelete} className="text-red-400">
          <Trash2 className="h-4 w-4" /> حذف
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
