import { NextResponse } from 'next/server'
import { db, dbReady } from '@/lib/db'
import { isLmAuthed } from '@/lib/lm-session'

// ============================================================
// AXENTRO License Manager — قايمة العملاء السابقين
// GET /api/lm/clients → عملاء مميزون (بالاسم والإيميل) لتعبئة
// تلقائية عند إنشاء ترخيص جديد لعميل قديم
// ============================================================

export async function GET() {
  await dbReady()
  if (!(await isLmAuthed())) {
    return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 })
  }

  try {
    const licenses = await db.license.findMany({
      select: {
        clientName: true,
        clientEmail: true,
        projectId: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    })

    // تجميع العملاء المميزين (آخر ظهور لكل عميل في الأول)
    const seen = new Map<string, { name: string; email: string | null; lastProjectId: string | null; licensesCount: number }>()
    for (const l of licenses) {
      const k = `${l.clientName.trim().toLowerCase()}|${(l.clientEmail ?? '').trim().toLowerCase()}`
      if (!seen.has(k)) {
        seen.set(k, { name: l.clientName, email: l.clientEmail, lastProjectId: l.projectId, licensesCount: 1 })
      } else {
        seen.get(k)!.licensesCount += 1
      }
    }

    return NextResponse.json({
      clients: [...seen.values()].sort((a, b) => a.name.localeCompare(b.name, 'ar')),
    })
  } catch (e) {
    console.error('[lm/clients] failed:', e)
    return NextResponse.json({ error: 'حدث خطأ غير متوقع' }, { status: 500 })
  }
}
