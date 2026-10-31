import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { ApiError, handleApiError } from '@/lib/api-utils'

// ============================================================
// POST /api/counters - إضافة نافذة خدمة / غرفة كشف
// ============================================================
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    const tenantId = String(body?.tenantId ?? '')
    const name = String(body?.name ?? '').trim().slice(0, 60)
    const serviceId = body?.serviceId ? String(body.serviceId) : null

    if (!tenantId || !name) {
      return NextResponse.json({ error: 'اسم النافذة مطلوب' }, { status: 400 })
    }
    const tenant = await db.tenant.findUnique({ where: { id: tenantId } })
    if (!tenant) throw new ApiError(404, 'المنشأة غير موجودة')

    const counter = await db.counter.create({
      data: { tenantId, name, serviceId: serviceId || null },
      include: { service: true },
    })
    return NextResponse.json({ counter }, { status: 201 })
  } catch (e) {
    return handleApiError(e)
  }
}
