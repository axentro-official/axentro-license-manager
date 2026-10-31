import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { handleApiError } from '@/lib/api-utils'
import { isSubscriptionActive } from '@/lib/queue-engine'

// ============================================================
// POST /api/tenants/lookup - دخول لوحة المنشأة بالكود
// ============================================================
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    const code = String(body?.code ?? '').trim().toUpperCase()
    if (!code) {
      return NextResponse.json({ error: 'كود المنشأة مطلوب' }, { status: 400 })
    }
    const tenant = await db.tenant.findUnique({ where: { code } })
    if (!tenant) {
      return NextResponse.json({ error: 'لا توجد منشأة بهذا الكود' }, { status: 404 })
    }
    return NextResponse.json({
      tenant: {
        id: tenant.id,
        name: tenant.name,
        code: tenant.code,
        category: tenant.category,
        status: tenant.status,
        plan: tenant.plan,
        planExpiresAt: tenant.planExpiresAt?.toISOString() ?? null,
        alertMinutes: tenant.alertMinutes,
      },
      subscriptionActive: isSubscriptionActive(tenant),
    })
  } catch (e) {
    return handleApiError(e)
  }
}
