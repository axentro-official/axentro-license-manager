import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { ApiError, handleApiError } from '@/lib/api-utils'
import { isSubscriptionActive, publishQueueUpdate, withLock } from '@/lib/queue-engine'

// ============================================================
// POST /api/license/redeem - استخدام كود اشتراك لتفعيل/تمديد
// ذري عبر updateMany: الكود لا يمكن استخدامه مرتين مهما تزامنت الطلبات
// ============================================================
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    const code = String(body?.code ?? '').trim().toUpperCase()
    const tenantId = String(body?.tenantId ?? '')
    if (!code || !tenantId) {
      return NextResponse.json({ error: 'الكود ومعرف المنشأة مطلوبان' }, { status: 400 })
    }

    const result = await withLock(`license:${code}`, async () => {
      const license = await db.licenseCode.findUnique({ where: { code } })
      if (!license) throw new ApiError(404, 'كود غير صحيح - تحقق من الكود وحاول مجددًا')

      // ---- استبدال ذري: ينجح مرة واحدة فقط ----
      const claim = await db.licenseCode.updateMany({
        where: { id: license.id, used: false },
        data: { used: true, usedById: tenantId, usedAt: new Date() },
      })
      if (claim.count === 0) {
        throw new ApiError(409, 'هذا الكود مستخدم بالفعل')
      }

      const tenant = await db.tenant.findUnique({ where: { id: tenantId } })
      if (!tenant) throw new ApiError(404, 'المنشأة غير موجودة')

      const base =
        tenant.planExpiresAt && tenant.planExpiresAt.getTime() > Date.now()
          ? tenant.planExpiresAt
          : new Date()
      const newExpiry = new Date(base.getTime() + license.days * 86400000)

      await db.tenant.update({
        where: { id: tenantId },
        data: { plan: license.plan, planExpiresAt: newExpiry, status: 'active' },
      })

      return { plan: license.plan, planExpiresAt: newExpiry }
    })

    await publishQueueUpdate(tenantId)

    return NextResponse.json({
      ok: true,
      plan: result.plan,
      planExpiresAt: result.planExpiresAt.toISOString(),
      subscriptionActive: true,
    })
  } catch (e) {
    return handleApiError(e)
  }
}
