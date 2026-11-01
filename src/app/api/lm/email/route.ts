import { NextRequest, NextResponse } from 'next/server'
import { db, dbReady } from '@/lib/db'
import { isLmAuthed } from '@/lib/lm-session'
import { getLmSetting } from '@/lib/lm'
import { emailStatusInfo, sendTestEmail } from '@/lib/lm-email'

// ============================================================
// /api/lm/email
// GET  حالة البريد + آخر سجل إيميلات (للإعدادات)
// POST { action: 'test' } — إرسال إيميل تجريبي لبريد الإدارة
// ============================================================

const KIND_LABELS: Record<string, string> = {
  new: 'اشتراك جديد',
  lifetime: 'مدى الحياة',
  renewed: 'تجديد',
  warning: 'تنبيه انتهاء',
  expired: 'إشعار انتهاء',
  test: 'إيميل تجريبي',
}

const STATUS_LABELS: Record<string, string> = {
  sent: 'تم الإرسال',
  failed: 'فشل',
  simulated: 'وضع المحاكاة',
}

export async function GET() {
  if (!(await isLmAuthed())) return NextResponse.json({ error: 'غير مصرح' }, { status: 401 })
  try {
    await dbReady()
    const s = await getLmSetting()
    const logs = await db.emailLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 25,
      include: { license: { select: { key: true, clientName: true } } },
    })
    return NextResponse.json({
      email: emailStatusInfo(s),
      adminEmail: s.adminEmail,
      brandLink: s.brandLink,
      logs: logs.map((l) => ({
        id: l.id,
        kind: l.kind,
        kindLabel: KIND_LABELS[l.kind] ?? l.kind,
        toEmail: l.toEmail,
        subject: l.subject,
        status: l.status,
        statusLabel: STATUS_LABELS[l.status] ?? l.status,
        error: l.error,
        licenseKey: l.license?.key ?? null,
        clientName: l.license?.clientName ?? null,
        createdAt: l.createdAt.toISOString(),
      })),
    })
  } catch (e) {
    console.error('[lm/email] get failed:', e)
    return NextResponse.json({ error: 'حدث خطأ غير متوقع' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  if (!(await isLmAuthed())) return NextResponse.json({ error: 'غير مصرح' }, { status: 401 })
  try {
    await dbReady()
    const body = await req.json().catch(() => ({}))
    if (String(body?.action) !== 'test')
      return NextResponse.json({ error: 'إجراء غير معروف' }, { status: 400 })
    const result = await sendTestEmail(req.nextUrl.origin)
    return NextResponse.json(result)
  } catch (e) {
    console.error('[lm/email] test failed:', e)
    return NextResponse.json(
      { status: 'failed', error: e instanceof Error ? e.message : 'حدث خطأ غير متوقع' },
      { status: 500 }
    )
  }
}
