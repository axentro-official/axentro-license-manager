import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { ApiError, handleApiError, requireAdminCode } from '@/lib/api-utils'
import { isSubscriptionActive } from '@/lib/queue-engine'
import { getPlan } from '@/lib/config'

function randomTenantCode(): string {
  return Math.random().toString(36).slice(2, 8).toUpperCase().padEnd(6, 'X')
}

// ============================================================
// GET /api/tenants?adminCode=xxx - قائمة المنشآت (للأدمن)
// ============================================================
export async function GET(req: NextRequest) {
  try {
    requireAdminCode(req.nextUrl.searchParams.get('adminCode'))
    const tenants = await db.tenant.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        services: { select: { id: true } },
        _count: { select: { tickets: true } },
      },
    })
    const monthStart = new Date()
    monthStart.setDate(1)
    monthStart.setHours(0, 0, 0, 0)

    const rows = await Promise.all(
      tenants.map(async (t) => {
        const ticketsThisMonth = await db.ticket.count({
          where: { tenantId: t.id, createdAt: { gte: monthStart } },
        })
        return {
          id: t.id,
          name: t.name,
          code: t.code,
          category: t.category,
          phone: t.phone,
          address: t.address,
          status: t.status,
          plan: t.plan,
          planExpiresAt: t.planExpiresAt?.toISOString() ?? null,
          active: isSubscriptionActive(t),
          servicesCount: t.services.length,
          ticketsTotal: t._count.tickets,
          ticketsThisMonth,
          createdAt: t.createdAt.toISOString(),
        }
      })
    )
    return NextResponse.json({ tenants: rows })
  } catch (e) {
    return handleApiError(e)
  }
}

// ============================================================
// POST /api/tenants - إنشاء منشأة جديدة (الأدمن)
// ============================================================
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    requireAdminCode(body?.adminCode)

    const name = String(body?.name ?? '').trim().slice(0, 80)
    const category = ['clinic', 'lab', 'office', 'other'].includes(body?.category)
      ? body.category
      : 'clinic'
    const phone = body?.phone ? String(body.phone).trim().slice(0, 20) : null
    const address = body?.address ? String(body.address).trim().slice(0, 120) : null
    const plan = ['basic', 'pro', 'enterprise'].includes(body?.plan) ? body.plan : 'basic'
    const planDays = Math.max(0, Math.min(3650, Number(body?.planDays) || 30))

    if (!name) return NextResponse.json({ error: 'اسم المنشأة مطلوب' }, { status: 400 })

    // توليد كود فريد
    let code = randomTenantCode()
    for (let i = 0; i < 5; i++) {
      const exists = await db.tenant.findUnique({ where: { code } })
      if (!exists) break
      code = randomTenantCode()
    }

    const tenant = await db.tenant.create({
      data: {
        name,
        code,
        category,
        phone,
        address,
        plan,
        status: 'active',
        planExpiresAt: planDays > 0 ? new Date(Date.now() + planDays * 86400000) : null,
      },
    })
    return NextResponse.json({ tenant }, { status: 201 })
  } catch (e) {
    return handleApiError(e)
  }
}
