import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { ApiError, handleApiError, requireAdminCode } from '@/lib/api-utils'
import { publishQueueUpdate } from '@/lib/queue-engine'

// ============================================================
// PATCH /api/tenants/[id] - إدارة منشأة (للأدمن)
// actions: suspend | activate | extend | setAlert
// ============================================================
export async function PATCH(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await ctx.params
    const body = await req.json().catch(() => ({}))
    requireAdminCode(body?.adminCode)

    const tenant = await db.tenant.findUnique({ where: { id } })
    if (!tenant) throw new ApiError(404, 'المنشأة غير موجودة')

    const action = String(body?.action ?? '')
    switch (action) {
      case 'suspend': {
        const updated = await db.tenant.update({ where: { id }, data: { status: 'suspended' } })
        await publishQueueUpdate(id)
        return NextResponse.json({ tenant: updated })
      }
      case 'activate': {
        const updated = await db.tenant.update({ where: { id }, data: { status: 'active' } })
        await publishQueueUpdate(id)
        return NextResponse.json({ tenant: updated })
      }
      case 'extend': {
        const days = Math.max(1, Math.min(3650, Number(body?.days) || 30))
        const base =
          tenant.planExpiresAt && tenant.planExpiresAt.getTime() > Date.now()
            ? tenant.planExpiresAt
            : new Date()
        const updated = await db.tenant.update({
          where: { id },
          data: { planExpiresAt: new Date(base.getTime() + days * 86400000), status: 'active' },
        })
        await publishQueueUpdate(id)
        return NextResponse.json({ tenant: updated })
      }
      case 'setAlert': {
        const minutes = Math.max(1, Math.min(120, Number(body?.alertMinutes) || 15))
        const updated = await db.tenant.update({ where: { id }, data: { alertMinutes: minutes } })
        await publishQueueUpdate(id)
        return NextResponse.json({ tenant: updated })
      }
      default:
        throw new ApiError(400, 'إجراء غير معروف')
    }
  } catch (e) {
    return handleApiError(e)
  }
}
