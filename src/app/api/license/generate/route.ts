import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { ApiError, handleApiError, requireAdminCode } from '@/lib/api-utils'
import { generateLicenseCode } from '@/lib/queue-engine'

// ============================================================
// POST /api/license/generate - توليد أكواد اشتراك (الأدمن)
// ============================================================
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    requireAdminCode(body?.adminCode)

    const plan = ['basic', 'pro', 'enterprise'].includes(body?.plan)
      ? body.plan
      : 'basic'
    const days = Math.max(1, Math.min(3650, Number(body?.days) || 30))
    const qty = Math.max(1, Math.min(50, Number(body?.qty) || 1))
    const note = body?.note ? String(body.note).slice(0, 120) : null

    const created: Array<{ code: string; plan: string; days: number; note: string | null }> = []
    for (let i = 0; i < qty; i++) {
      let code = generateLicenseCode()
      for (let r = 0; r < 5; r++) {
        const exists = await db.licenseCode.findUnique({ where: { code } })
        if (!exists) break
        code = generateLicenseCode()
      }
      created.push({ code, plan, days, note })
    }
    await db.licenseCode.createMany({ data: created })

    return NextResponse.json({ codes: created.map((c) => c.code) }, { status: 201 })
  } catch (e) {
    return handleApiError(e)
  }
}
