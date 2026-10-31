import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { handleApiError, requireAdminCode } from '@/lib/api-utils'
import { isSubscriptionActive, startOfDay } from '@/lib/queue-engine'
import { getPlan } from '@/lib/config'

// ============================================================
// GET /api/admin/stats?adminCode=xxx - إحصائيات المنصة للأدمن
// ============================================================
export async function GET(req: NextRequest) {
  try {
    requireAdminCode(req.nextUrl.searchParams.get('adminCode'))

    const tenants = await db.tenant.findMany({
      include: { _count: { select: { tickets: true, services: true } } },
    })
    const today = startOfDay()
    const monthStart = new Date()
    monthStart.setDate(1)
    monthStart.setHours(0, 0, 0, 0)

    const ticketsToday = await db.ticket.count({ where: { createdAt: { gte: today } } })
    const ticketsTotal = await db.ticket.count()
    const ticketsThisMonth = await db.ticket.count({
      where: { createdAt: { gte: monthStart } },
    })

    // متوسط الانتظار الفعلي على مستوى المنصة اليوم
    const todayCalled = await db.ticket.findMany({
      where: { calledAt: { not: null }, createdAt: { gte: today } },
      select: { createdAt: true, calledAt: true },
    })
    const waits = todayCalled.map(
      (t) => (t.calledAt!.getTime() - t.createdAt.getTime()) / 60000
    )
    const avgWait =
      waits.length > 0
        ? Math.round((waits.reduce((a, b) => a + b, 0) / waits.length) * 10) / 10
        : null

    // توزيع الاشتراكات والإيراد الشهري التقديري
    const activeTenants = tenants.filter((t) => isSubscriptionActive(t))
    let mrr = 0
    const planCounts: Record<string, number> = { basic: 0, pro: 0, enterprise: 0, trial: 0 }
    for (const t of activeTenants) {
      planCounts[t.plan] = (planCounts[t.plan] ?? 0) + 1
      mrr += getPlan(t.plan).basePriceEGP
    }

    // حركة التذاكر آخر 7 أيام (منحنى نمو بسيط)
    const trend: Array<{ date: string; count: number }> = []
    const recent = await db.ticket.findMany({
      where: { createdAt: { gte: new Date(Date.now() - 7 * 86400000) } },
      select: { createdAt: true },
    })
    for (let i = 6; i >= 0; i--) {
      const d = new Date()
      d.setHours(0, 0, 0, 0)
      d.setDate(d.getDate() - i)
      const next = new Date(d.getTime() + 86400000)
      trend.push({
        date: `${d.getDate()}/${d.getMonth() + 1}`,
        count: recent.filter((t) => t.createdAt >= d && t.createdAt < next).length,
      })
    }

    const totalCodes = await db.licenseCode.count()
    const usedCodes = await db.licenseCode.count({ where: { used: true } })

    return NextResponse.json({
      tenantsTotal: tenants.length,
      tenantsActive: activeTenants.length,
      tenantsSuspended: tenants.filter((t) => t.status === 'suspended').length,
      expired: tenants.length - activeTenants.length,
      ticketsToday,
      ticketsThisMonth,
      ticketsTotal,
      avgWaitMinutes: avgWait,
      planCounts,
      monthlyRecurringRevenueEGP: mrr,
      trend,
      codesTotal: totalCodes,
      codesUsed: usedCodes,
      codesAvailable: totalCodes - usedCodes,
    })
  } catch (e) {
    return handleApiError(e)
  }
}
