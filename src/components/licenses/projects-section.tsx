'use client'

// ============================================================
// لوحة التراخيص — قسم المشاريع
// كل برامج Axentro في مكان واحد
// ============================================================

import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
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
import { FolderKanban, Loader2, Pencil, Plus, Trash2 } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { fmtD, lmApi, type LmProject } from './lm-shared'

export default function ProjectsSection({ refreshKey }: { refreshKey: number }) {
  const { toast } = useToast()
  const [projects, setProjects] = useState<LmProject[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<LmProject | null>(null)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [busy, setBusy] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<LmProject | null>(null)

  const load = useCallback(async () => {
    try {
      const d = await lmApi<{ projects: LmProject[] }>('/api/lm/projects')
      setProjects(d.projects)
    } catch {
      /* تجاهل */
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load, refreshKey])

  const openCreate = () => {
    setEditing(null)
    setName('')
    setDescription('')
    setDialogOpen(true)
  }

  const openEdit = (p: LmProject) => {
    setEditing(p)
    setName(p.name)
    setDescription(p.description ?? '')
    setDialogOpen(true)
  }

  const submit = async () => {
    if (!name.trim()) return toast({ title: 'اكتب اسم المشروع', variant: 'destructive' })
    setBusy(true)
    try {
      if (editing) {
        await lmApi(`/api/lm/projects/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ name: name.trim(), description }),
        })
        toast({ title: 'تم تعديل المشروع' })
      } else {
        await lmApi('/api/lm/projects', {
          method: 'POST',
          body: JSON.stringify({ name: name.trim(), description }),
        })
        toast({ title: 'تمت إضافة المشروع 🎉' })
      }
      setDialogOpen(false)
      void load()
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : 'خطأ', variant: 'destructive' })
    } finally {
      setBusy(false)
    }
  }

  const submitDelete = async () => {
    if (!deleteTarget) return
    setBusy(true)
    try {
      await lmApi(`/api/lm/projects/${deleteTarget.id}`, { method: 'DELETE' })
      toast({ title: 'تم حذف المشروع' })
      setDeleteTarget(null)
      void load()
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : 'خطأ', variant: 'destructive' })
      setDeleteTarget(null)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-neutral-100">المشاريع</h1>
          <p className="text-sm text-neutral-400 mt-1">
            كل برامجك خاضعة لاسم Axentro — الترخيص نفسه موحّد بغض النظر عن المشروع
          </p>
        </div>
        <Button
          size="sm"
          className="bg-ax-accent text-ax-btn-text hover:bg-ax-accent-dark font-bold"
          onClick={openCreate}
        >
          <Plus className="h-4 w-4" /> مشروع جديد
        </Button>
      </div>

      {loading ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} className="border-neutral-800 bg-neutral-900/50">
              <CardContent className="h-28 animate-pulse bg-neutral-900/0" />
            </Card>
          ))}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {projects.map((p) => (
            <Card key={p.id} className="group border-neutral-800 bg-neutral-900/50 transition-colors hover:border-ax-accent/30">
              <CardContent className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-ax-accent/10">
                      <FolderKanban className="h-5 w-5 text-ax-accent" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-extrabold text-neutral-100">{p.name}</p>
                      <p className="text-[11px] text-neutral-400">
                        أُضيف {fmtD(p.createdAt)}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                    <Button size="icon" variant="ghost" className="h-8 w-8 text-neutral-400" onClick={() => openEdit(p)} aria-label="تعديل">
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 text-red-400/70 hover:text-red-400"
                      onClick={() => setDeleteTarget(p)}
                      aria-label="حذف"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
                {p.description ? (
                  <p className="mt-3 line-clamp-2 text-xs leading-6 text-neutral-400">{p.description}</p>
                ) : null}
                <div className="mt-4 flex gap-4 border-t border-neutral-800/70 pt-3 text-xs">
                  <span className="text-neutral-400">
                    <span className="font-black text-neutral-100 tnum">{p.licensesTotal ?? 0}</span> ترخيص إجمالي
                  </span>
                  <span className="text-neutral-400">
                    <span className="font-black text-emerald-400 tnum">{p.licensesActive ?? 0}</span> نشط الآن
                  </span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* نافذة إضافة/تعديل */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="border-neutral-800 bg-neutral-900 text-neutral-100 sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{editing ? 'تعديل المشروع' : 'مشروع جديد'}</DialogTitle>
            <DialogDescription className="text-neutral-400">
              المشروع بيحدد البرنامج اللي الترخيص تابع له — واسمه بيظهر في الإيميلات والرسائل
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3.5">
            <div className="space-y-1.5">
              <Label>اسم المشروع</Label>
              <Input
                className="bg-neutral-950 border-neutral-800"
                placeholder="مثال: برنامج فواتير المحلات"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>
                وصف <span className="text-neutral-400 font-normal">(اختياري)</span>
              </Label>
              <Textarea
                rows={3}
                className="bg-neutral-950 border-neutral-800"
                placeholder="وصف مختصر للبرنامج"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setDialogOpen(false)} className="text-neutral-400">
              إلغاء
            </Button>
            <Button
              onClick={() => void submit()}
              disabled={busy}
              className="bg-ax-accent text-ax-btn-text hover:bg-ax-accent-dark font-bold"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : editing ? 'حفظ' : 'إضافة'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* تأكيد الحذف */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(v) => !v && setDeleteTarget(null)}>
        <AlertDialogContent className="border-neutral-800 bg-neutral-900 text-neutral-100">
          <AlertDialogHeader>
            <AlertDialogTitle>حذف المشروع؟</AlertDialogTitle>
            <AlertDialogDescription className="text-neutral-400 leading-6">
              «{deleteTarget?.name}» — الحذف متاح فقط للمشاريع الفارغة (بدون أي تراخيص).
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-neutral-700 bg-transparent text-neutral-300 hover:bg-neutral-800">
              إلغاء
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault()
                void submitDelete()
              }}
              disabled={busy}
              className="bg-red-600 text-white hover:bg-red-500"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'حذف'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
