import { NextRequest, NextResponse } from 'next/server'
import { checkAndSendAlerts } from '@/lib/lm-email'

// ============================================================
// GET /api/cron/alerts — فحص دوري للتنبيهات (Vercel Cron يوميًا)
// نفس فكرة Trigger الشيت القديم: كل ترخيص نشط قرب الانتهاء
// (بنسبة التنبيه من إعدادات المدة) يوصله إيميل تنبيه مرة واحدة،
// والمنتهي يوصله إشعار انتهاء وتتحول حالته تلقائيًا.
// التوثيق: Bearer CRON_SECRET من Vercel أو ?secret=<LM_SECRET>
// ============================================================

export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET ?? ''
  const lmSecret = process.env.LM_SECRET ?? 'axentro-license-manager-2026'
  const bearer = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
  const querySecret = req.nextUrl.searchParams.get('secret') ?? ''

  const authorized =
    (cronSecret && bearer === cronSecret) ||
    (bearer && bearer === lmSecret) ||
    (querySecret && querySecret === lmSecret)

  if (!authorized) {
    return NextResponse.json({ error: 'غير مصرح' }, { status: 401 })
  }

  try {
    const origin = req.nextUrl.origin
    const result = await checkAndSendAlerts(origin)
    return NextResponse.json({ ok: true, ...result })
  } catch (e) {
    console.error('[cron/alerts] failed:', e)
    return NextResponse.json({ error: 'فشل فحص التنبيهات' }, { status: 500 })
  }
}
