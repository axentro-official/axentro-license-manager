import { NextRequest, NextResponse } from 'next/server'
import { db, dbReady } from '@/lib/db'
import { isLmAuthed } from '@/lib/lm-session'

// ============================================================
// /api/lm/projects/[id]
// PATCH  تعديل مشروع
// DELETE حذف مشروع (مرفوض إذا كان فيه تراخيص)
// ============================================================

type Ctx = { params: Promise<{ id: string }> }

export async function PATCH(req: NextRequest, ctx: Ctx) {
  await dbReady()
  if (!(await isLmAuthed())) return NextResponse.json({ error: 'غير مصرح' }, { status: 401 })
  try {
    const { id } = await ctx.params
    const body = await req.json().catch(() => ({}))
    const name = body?.name !== undefined ? String(body.name).trim() : undefined
    const description =
      body?.description !== undefined ? String(body.description).slice(0, 300) || null : undefined
    if (name !== undefined && !name) return NextResponse.json({ error: 'اسم المشروع مطلوب' }, { status: 400 })
    if (name) {
      const dup = await db.project.findFirst({ where: { name, id: { not: id } } })
      if (dup) return NextResponse.json({ error: 'يوجد مشروع بنفس الاسم' }, { status: 409 })
    }
    const project = await db.project.update({
      where: { id },
      data: { ...(name !== undefined ? { name } : {}), ...(description !== undefined ? { description } : {}) },
    })
    return NextResponse.json({ project })
  } catch (e) {
    console.error('[lm/projects/id] patch failed:', e)
    return NextResponse.json({ error: 'حدث خطأ غير متوقع' }, { status: 500 })
  }
}

export async function DELETE(_req: NextRequest, ctx: Ctx) {
  await dbReady()
  if (!(await isLmAuthed())) return NextResponse.json({ error: 'غير مصرح' }, { status: 401 })
  try {
    const { id } = await ctx.params
    const count = await db.license.count({ where: { projectId: id } })
    if (count > 0) {
      return NextResponse.json(
        { error: `لا يمكن حذف مشروع فيه ${count} ترخيص — انقل أو احذف التراخيص أولًا` },
        { status: 409 }
      )
    }
    await db.project.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error('[lm/projects/id] delete failed:', e)
    return NextResponse.json({ error: 'حدث خطأ غير متوقع' }, { status: 500 })
  }
}
