import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { isLmAuthed } from '@/lib/lm-session'
import { getLmSetting, hashPassword, verifyPassword, isDefaultPassword } from '@/lib/lm'

// ============================================================
// /api/lm/settings
// GET  الإعدادات الحالية
// PUT  تعديل نسبة التنبيه / بيانات البراند / كلمة المرور
// ============================================================

export async function GET() {
  if (!(await isLmAuthed())) return NextResponse.json({ error: 'غير مصرح' }, { status: 401 })
  const s = await getLmSetting()
  return NextResponse.json({
    alertPercent: s.alertPercent,
    adminEmail: s.adminEmail,
    brandLink: s.brandLink,
    usingDefaultPassword: isDefaultPassword(s.passwordHash),
  })
}

export async function PUT(req: NextRequest) {
  if (!(await isLmAuthed())) return NextResponse.json({ error: 'غير مصرح' }, { status: 401 })
  try {
    const body = await req.json().catch(() => ({}))
    const data: { alertPercent?: number; adminEmail?: string; brandLink?: string; passwordHash?: string } = {}

    if (body?.alertPercent !== undefined) {
      const p = Math.floor(Number(body.alertPercent))
      if (!Number.isFinite(p) || p < 5 || p > 90)
        return NextResponse.json({ error: 'نسبة التنبيه يجب أن تكون بين 5 و 90' }, { status: 400 })
      data.alertPercent = p
    }
    if (body?.adminEmail !== undefined) {
      const email = String(body.adminEmail).trim()
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
        return NextResponse.json({ error: 'بريد غير صحيح' }, { status: 400 })
      data.adminEmail = email || 'axentroofficial@gmail.com'
    }
    if (body?.brandLink !== undefined) {
      const link = String(body.brandLink).trim()
      if (link && !/^https?:\/\//.test(link))
        return NextResponse.json({ error: 'الرابط يجب أن يبدأ بـ http(s)://' }, { status: 400 })
      data.brandLink = link || 'https://axentro.site/links.html'
    }
    if (body?.newPassword) {
      const s = await getLmSetting()
      const current = String(body?.currentPassword ?? '')
      if (!verifyPassword(current, s.passwordHash))
        return NextResponse.json({ error: 'كلمة المرور الحالية غير صحيحة' }, { status: 401 })
      const next = String(body.newPassword)
      if (next.length < 6)
        return NextResponse.json({ error: 'كلمة المرور الجديدة 6 أحرف على الأقل' }, { status: 400 })
      data.passwordHash = hashPassword(next)
    }

    await db.adminSetting.update({ where: { id: 'app' }, data })
    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error('[lm/settings] update failed:', e)
    return NextResponse.json({ error: 'حدث خطأ غير متوقع' }, { status: 500 })
  }
}
