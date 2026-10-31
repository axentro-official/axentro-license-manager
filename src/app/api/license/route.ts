import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { handleApiError, requireAdminCode } from '@/lib/api-utils'
import { getPlan } from '@/lib/config'

// ============================================================
// GET /api/license?adminCode=xxx - قائمة أكواد الاشتراك (الأدمن)
// ============================================================
export async function GET(req: NextRequest) {
  try {
    requireAdminCode(req.nextUrl.searchParams.get('adminCode'))
    const codes = await db.licenseCode.findMany({
      orderBy: { createdAt: 'desc' },
      take: 200,
      include: { usedBy: { select: { name: true, code: true } } },
    })
    return NextResponse.json({
      codes: codes.map((c) => ({
        id: c.id,
        code: c.code,
        plan: c.plan,
        planName: getPlan(c.plan).name,
        days: c.days,
        note: c.note,
        used: c.used,
        usedAt: c.usedAt?.toISOString() ?? null,
        usedByTenant: c.usedBy?.name ?? null,
        createdAt: c.createdAt.toISOString(),
      })),
    })
  } catch (e) {
    return handleApiError(e)
  }
}
