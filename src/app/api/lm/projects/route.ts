import { NextRequest, NextResponse } from 'next/server'
import { db, dbReady } from '@/lib/db'
import { isLmAuthed } from '@/lib/lm-session'

// ============================================================
// /api/lm/projects — إدارة مشاريع Axentro
// GET  القائمة + عدد التراخيص
// POST إضافة مشروع
// ============================================================

export async function GET() {
  await dbReady()
  if (!(await isLmAuthed())) return NextResponse.json({ error: 'غير مصرح' }, { status: 401 })
  try {
    const projects = await db.project.findMany({
      include: { _count: { select: { licenses: true } } },
      orderBy: { createdAt: 'asc' },
    })
    const activeCounts = await db.license.groupBy({
      by: ['projectId'],
      where: { status: 'Active' },
      _count: { _all: true },
    })
    return NextResponse.json({
      projects: projects.map((p) => ({
        id: p.id,
        name: p.name,
        description: p.description,
        createdAt: p.createdAt.toISOString(),
        licensesTotal: p._count.licenses,
        licensesActive: activeCounts.find((c) => c.projectId === p.id)?._count._all ?? 0,
      })),
    })
  } catch (e) {
    console.error('[lm/projects] list failed:', e)
    return NextResponse.json({ error: 'حدث خطأ غير متوقع' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  await dbReady()
  if (!(await isLmAuthed())) return NextResponse.json({ error: 'غير مصرح' }, { status: 401 })
  try {
    const body = await req.json().catch(() => ({}))
    const name = String(body?.name ?? '').trim()
    const description = body?.description ? String(body.description).slice(0, 300) : null
    if (!name) return NextResponse.json({ error: 'اكتب اسم المشروع' }, { status: 400 })
    const exists = await db.project.findUnique({ where: { name } })
    if (exists) return NextResponse.json({ error: 'يوجد مشروع بنفس الاسم' }, { status: 409 })
    const project = await db.project.create({ data: { name, description } })
    return NextResponse.json({ project }, { status: 201 })
  } catch (e) {
    console.error('[lm/projects] create failed:', e)
    return NextResponse.json({ error: 'حدث خطأ غير متوقع' }, { status: 500 })
  }
}
