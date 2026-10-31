import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { ApiError, handleApiError } from '@/lib/api-utils'
import { buildQueueSnapshot, publishQueueUpdate, withLock } from '@/lib/queue-engine'
import { emitTo } from '@/lib/socket-emit'
import { SocketEvents } from '@/lib/queue-types'

// ============================================================
// GET /api/queue?tenantId=xxx - لقطة الطابور الكاملة
// ============================================================
export async function GET(req: NextRequest) {
  try {
    const tenantId = req.nextUrl.searchParams.get('tenantId')
    if (!tenantId) {
      return NextResponse.json({ error: 'tenantId مطلوب' }, { status: 400 })
    }
    const snap = await buildQueueSnapshot(tenantId)
    if (!snap) {
      return NextResponse.json({ error: 'المنشأة غير موجودة' }, { status: 404 })
    }
    return NextResponse.json(snap)
  } catch (e) {
    return handleApiError(e)
  }
}
