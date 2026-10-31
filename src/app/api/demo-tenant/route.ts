import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { handleApiError } from '@/lib/api-utils'

// ============================================================
// GET /api/demo-tenant - يعيد أول منشأة نشطة (للتجربة بدون QR)
// ============================================================
export async function GET() {
  try {
    const tenant = await db.tenant.findFirst({
      where: { status: 'active' },
      orderBy: { createdAt: 'asc' },
      select: { id: true, name: true, code: true },
    })
    if (!tenant) {
      return NextResponse.json({ error: 'لا توجد منشآت بعد' }, { status: 404 })
    }
    return NextResponse.json({ tenant })
  } catch (e) {
    return handleApiError(e)
  }
}
