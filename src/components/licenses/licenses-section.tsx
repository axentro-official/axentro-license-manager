'use client'

// ============================================================
// لوحة التراخيص — قسم التراخيص (جدول + فلاتر + إجراءات)
// ============================================================

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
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
  Upload,
} from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import {
  deviceLine,
  fmtDT,
  leftText,
  lmApi,
  locationLine,
  StatusBadge,
  type LmLicense,
  type LmProject,
} from './lm-shared'
import {
  CreateLicenseDialog,
  DeleteLicenseDialog,
  DetailsSheet,
  ImportDialog,
  RenewDialog,
} from './license-dialogs'

interface ListResponse {
  items: LmLicense[]
  total: number
  page: number
  pageSize: number
}

export default function LicensesSection({ refreshKey }: { refreshKey: number }) {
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
  const [importOpen, setImportOpen] = useState(false)
  const [renewTarget, setRenewTarget] = useState<LmLicense | null>(null)
  const [detailsTarget, setDetailsTarget] = useState<LmLicense | null>(null)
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

  const statusLabel = useMemo(
    () => ({ all: 'كل الحالات', Active: 'نشط', Suspended: 'موقوف', Expired: 'منتهي' }),
    []
  )

  return (
    <div className="space-y-5">
      {/* الهيدر */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-neutral-100">التراخيص</h1>
          <p className="text-sm text-neutral-500 mt-1">
            {total} ترخيص — مفاتيح موحدة باسم Axentro مع قفل بصمة الجهاز
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            className="bg-ax-accent text-ax-btn-text hover:bg-ax-accent-dark font-bold"
            onClick={() => setCreateOpen(true)}
          >
            <Plus className="h-4 w-4" /> ترخيص جديد
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="border-neutral-700 text-neutral-300 hover:bg-neutral-800"
            onClick={() => setImportOpen(true)}
          >
            استيراد قديم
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
          className="h-9 w-full sm:w-64 bg-neutral-900/70 border-neutral-800"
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
              <KeyRound className="mx-auto mb-3 h-10 w-10 text-neutral-700" />
              {total === 0 ? (
                <>
                  <p className="text-sm font-bold text-neutral-400">مفيش تراخيص محفوظة لسه</p>
                  <p className="mt-1 text-xs text-neutral-600">
                    استورد التراخيص الحقيقية من شيت Google القديم — أو أنشئ ترخيص جديد باسم AX-
                  </p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    <Button
                      size="sm"
                      className="bg-ax-accent text-ax-btn-text hover:bg-ax-accent-dark font-bold"
                      onClick={() => setImportOpen(true)}
                    >
                      <Upload className="h-4 w-4" /> استيراد من Google Sheets
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="border-neutral-700 text-neutral-300 hover:bg-neutral-800"
                      onClick={() => setCreateOpen(true)}
                    >
                      <Plus className="h-4 w-4" /> ترخيص جديد
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <p className="text-sm text-neutral-500">مفيش تراخيص مطابقة للفلترة الحالية</p>
                  <Button
                    size="sm"
                    className="mt-4 bg-ax-accent text-ax-btn-text hover:bg-ax-accent-dark font-bold"
                    onClick={() => setCreateOpen(true)}
                  >
                    <Plus className="h-4 w-4" /> ترخيص جديد
                  </Button>
                </>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto nice-scroll">
              <table className="w-full min-w-[880px] text-sm">
                <thead>
                  <tr className="border-b border-neutral-800 text-right text-[11px] text-neutral-500">
                    <th className="px-4 py-3 font-bold">المفتاح</th>
                    <th className="px-4 py-3 font-bold">العميل</th>
                    <th className="px-4 py-3 font-bold">المشروع</th>
                    <th className="px-4 py-3 font-bold">المدة</th>
                    <th className="px-4 py-3 font-bold">الانتهاء</th>
                    <th className="px-4 py-3 font-bold">الحالة</th>
                    <th className="px-4 py-3 font-bold">الجهاز</th>
                    <th className="px-4 py-3 font-bold text-center">إجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((l) => (
                    <tr
                      key={l.id}
                      className="border-b border-neutral-900/80 transition-colors hover:bg-neutral-900/60"
                    >
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => setDetailsTarget(l)}
                          className="tnum text-xs font-bold text-ax-accent hover:text-ax-accent-dark"
                          dir="ltr"
                          title="عرض التفاصيل"
                        >
                          {l.key}
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <p className="max-w-36 truncate font-bold text-neutral-200">{l.clientName}</p>
                        {l.clientEmail ? (
                          <p className="max-w-36 truncate text-[10px] text-neutral-600" dir="ltr">
                            {l.clientEmail}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-xs text-neutral-400">{l.projectName}</span>
                      </td>
                      <td className="px-4 py-3 text-xs text-neutral-400">{l.durationText}</td>
                      <td className="px-4 py-3">
                        <p className="text-xs text-neutral-300 tnum">
                          {l.endDate ? fmtDT(l.endDate) : 'غير محدود ♾️'}
                        </p>
                        {l.status === 'Active' && l.endDate ? (
                          <p className="text-[10px] text-neutral-600">متبقي {leftText(l)}</p>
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
                              <p className="tnum text-[10px] text-neutral-600" dir="ltr">
                                {l.deviceIp}
                              </p>
                            ) : null}
                          </div>
                        ) : (
                          <span className="text-[11px] text-neutral-600">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button size="icon" variant="ghost" className="h-8 w-8 text-neutral-400" aria-label="إجراءات">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent
                            align="end"
                            className="border-neutral-800 bg-neutral-900 text-neutral-200"
                          >
                            <DropdownMenuItem onClick={() => setDetailsTarget(l)}>
                              <Eye className="h-4 w-4" /> التفاصيل والسجل
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => setRenewTarget(l)} disabled={l.durationUnit === 'lifetime'}>
                              🔄 تجديد
                            </DropdownMenuItem>
                            <DropdownMenuSeparator className="bg-neutral-800" />
                            {l.status === 'Active' ? (
                              <DropdownMenuItem onClick={() => void toggleStatus(l, 'suspend')} className="text-orange-400">
                                <Ban className="h-4 w-4" /> إيقاف
                              </DropdownMenuItem>
                            ) : (
                              <DropdownMenuItem
                                onClick={() => void toggleStatus(l, 'activate')}
                                className="text-emerald-400"
                                disabled={l.status === 'Expired'}
                              >
                                <CheckCircle2 className="h-4 w-4" /> تفعيل
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuSeparator className="bg-neutral-800" />
                            <DropdownMenuItem onClick={() => setDeleteTarget(l)} className="text-red-400">
                              <Trash2 className="h-4 w-4" /> حذف
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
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
              <span className="text-xs text-neutral-500 tnum">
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
      <ImportDialog open={importOpen} onOpenChange={setImportOpen} projects={projects} onImported={reload} />
      <RenewDialog
        license={renewTarget}
        open={!!renewTarget}
        onOpenChange={(v) => !v && setRenewTarget(null)}
        onRenewed={reload}
      />
      <DetailsSheet
        key={detailsTarget?.id ?? 'none'}
        license={detailsTarget}
        open={!!detailsTarget}
        onOpenChange={(v) => !v && setDetailsTarget(null)}
        onChanged={reload}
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
