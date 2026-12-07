import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { isLmAuthed, setLmSession } from '@/lib/lm-session'
import { getPublicKey } from '@/lib/lm-sign'
import { getLmSetting, hashPassword, verifyPassword, isDefaultPassword } from '@/lib/lm'
import { emailStatusInfo, encryptSecret } from '@/lib/lm-email'

// ============================================================
// /api/lm/settings
// GET  الإعدادات الحالية
// PUT  تعديل نسبة التنبيه / بيانات البراند / كلمة المرور
// ============================================================

export async function GET() {
  if (!(await isLmAuthed())) return NextResponse.json({ error: 'غير مصرح' }, { status: 401 })
  const s = await getLmSetting()
  let verifyPublicKey = ''
  try {
    verifyPublicKey = await getPublicKey()
  } catch (e) {
    console.error('[lm/settings] public key unavailable:', e)
  }
  return NextResponse.json({
    verifyPublicKey,
    alertPercent: s.alertPercent,
    adminEmail: s.adminEmail,
    brandLink: s.brandLink,
    usingDefaultPassword: isDefaultPassword(s.passwordHash),
    email: emailStatusInfo(s),
  })
}

export async function PUT(req: NextRequest) {
  if (!(await isLmAuthed())) return NextResponse.json({ error: 'غير مصرح' }, { status: 401 })
  try {
    const body = await req.json().catch(() => ({}))
    const data: {
      alertPercent?: number
      adminEmail?: string
      brandLink?: string
      passwordHash?: string
      smtpHost?: string
      smtpPort?: number
      smtpUser?: string
      smtpPass?: string
    } = {}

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
      if (next.length < 10 || !/[A-Za-z]/.test(next) || !/[0-9]/.test(next))
        return NextResponse.json(
          { error: 'كلمة المرور الجديدة لازم تكون 10 أحرف على الأقل وفيها حروف وأرقام' },
          { status: 400 }
        )
      data.passwordHash = hashPassword(next)
    }

    // ---------- إعدادات البريد الصادر ----------
    if (body?.email !== undefined && typeof body.email === 'object') {
      const em = body.email
      if (em.smtpHost !== undefined) {
        const host = String(em.smtpHost).trim()
        if (host && /\s/.test(host))
          return NextResponse.json({ error: 'سيرفر SMTP غير صحيح' }, { status: 400 })
        data.smtpHost = host || 'smtp.gmail.com'
      }
      if (em.smtpPort !== undefined) {
        const p = Math.floor(Number(em.smtpPort))
        if (!Number.isFinite(p) || p < 1 || p > 65535)
          return NextResponse.json({ error: 'البورت غير صحيح' }, { status: 400 })
        data.smtpPort = p
      }
      if (em.smtpUser !== undefined) {
        const u = String(em.smtpUser).trim()
        if (u && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(u))
          return NextResponse.json({ error: 'بريد المُرسِل غير صحيح' }, { status: 400 })
        data.smtpUser = u
      }
      if (em.smtpPass !== undefined) {
        const pass = String(em.smtpPass)
        if (pass === '__CLEAR__') {
          data.smtpPass = '' // مسح صريح للإعداد
        } else if (pass) {
          data.smtpPass = encryptSecret(pass) // يُحفظ مشفّر AES-256-GCM
        }
      }
    }

    await db.adminSetting.update({ where: { id: 'app' }, data })
    // تغيير كلمة المرور يلغي كل الجلسات القديمة؛ نجدد جلسة الجهاز الحالي فقط
    if (data.passwordHash) await setLmSession(data.passwordHash)
    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error('[lm/settings] update failed:', e)
    return NextResponse.json({ error: 'حدث خطأ غير متوقع' }, { status: 500 })
  }
}
