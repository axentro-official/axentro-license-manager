import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { ApiError, handleApiError } from '@/lib/api-utils'
import { publishQueueUpdate } from '@/lib/queue-engine'

// ============================================================
// PATCH /api/services/[id] - تعديل خدمة (الاسم/المتوسط/التفعيل)
// ============================================================
export async function PATCH(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await ctx.params
    const body = await req.json().catch(() => ({}))
    const service = await db.service.findUnique({ where: { id } })
    if (!service) throw new ApiError(404, 'الخدمة غير موجودة')

    const data: Record<string, unknown> = {}
    if (body?.name !== undefined) data.name = String(body.name).trim().slice(0, 60)
    if (body?.prefix !== undefined)
      data.prefix = String(body.prefix).trim().toUpperCase().slice(0, 2) || 'A'
    if (body?.avgMinutes !== undefined)
      data.avgMinutes = Math.max(1, Math.min(240, Number(body.avgMinutes) || 10))
    if (body?.active !== undefined) data.active = Boolean(body.active)

    const updated = await db.service.update({ where: { id }, data })
    // تغيير المتوسط يغيّر كل الأوقات المتوقعة - انشر التحديث فورًا
    await publishQueueUpdate(service.tenantId)
    return NextResponse.json({ service: updated })
  } catch (e) {
    return handleApiError(e)
  }
}

// ============================================================
// DELETE /api/services/[id] - حذف خدمة
// ============================================================
export async function DELETE(
  _req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await ctx.params
    const service = await db.service.findUnique({ where: { id } })
    if (!service) throw new ApiError(404, 'الخدمة غير موجودة')

    await db.service.delete({ where: { id } })
    await publishQueueUpdate(service.tenantId)
    return NextResponse.json({ ok: true })
  } catch (e) {
    return handleApiError(e)
  }
}
