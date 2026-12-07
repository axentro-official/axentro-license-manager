import { NextRequest, NextResponse } from 'next/server'
import crypto from 'node:crypto'
import { checkAndSendAlerts } from '@/lib/lm-email'

// فحص يومي للتنبيهات (Vercel Cron). التوثيق: Bearer CRON_SECRET أو LM_SECRET، بدون أي قيمة افتراضية.
function safeEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false
  return crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b))
}

export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET ?? ''
  const lmSecret = process.env.LM_SECRET ?? ''
  const bearer = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
  const querySecret = req.nextUrl.searchParams.get('secret') ?? ''

  const authorized =
    safeEqual(bearer, cronSecret) || safeEqual(bearer, lmSecret) || safeEqual(querySecret, lmSecret)

  if (!authorized) {
    return NextResponse.json({ error: 'غير مصرح' }, { status: 401 })
  }

  try {
    const result = await checkAndSendAlerts()
    return NextResponse.json({ ok: true, ...result })
  } catch (e) {
    console.error('[cron/alerts] failed:', e)
    return NextResponse.json({ error: 'فشل فحص التنبيهات' }, { status: 500 })
  }
}
