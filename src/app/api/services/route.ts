import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { ApiError, handleApiError } from '@/lib/api-utils'
import { publishQueueUpdate } from '@/lib/queue-engine'

// ============================================================
// POST /api/services - إضافة خدمة جديدة
// ============================================================
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    const tenantId = String(body?.tenantId ?? '')
    const name = String(body?.name ?? '').trim().slice(0, 60)
    const prefix = String(body?.prefix ?? '').trim().toUpperCase().slice(0, 2) || 'A'
    const avgMinutes = Math.max(1, Math.min(240, Number(body?.avgMinutes) || 10))

    if (!tenantId || !name) {
      return NextResponse.json({ error: 'اسم الخدمة مطلوب' }, { status: 400 })
    }
    const tenant = await db.tenant.findUnique({ where: { id: tenantId } })
    if (!tenant) throw new ApiError(404, 'المنشأة غير موجودة')

    const service = await db.service.create({
      data: { tenantId, name, prefix, avgMinutes },
    })
    await publishQueueUpdate(tenantId)
    return NextResponse.json({ service }, { status: 201 })
  } catch (e) {
    return handleApiError(e)
  }
}
