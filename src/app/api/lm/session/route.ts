import { NextRequest, NextResponse } from 'next/server'
import { checkAdminPassword, pruneVerifyEvents } from '@/lib/lm'
import { setLmSession, clearLmSession, isLmAuthed } from '@/lib/lm-session'
import { rateLimit, resetRateLimit, sweepIfNeeded, clientIp } from '@/lib/rate-limit'

// ============================================================
// جلسة لوحة تراخيص Axentro
// POST   تسجيل دخول (كلمة المرور → كوكي موقّع httpOnly)
// GET    فحص الجلسة
// DELETE تسجيل خروج
// محمي: 5 محاولات دخول كل 10 دقائق لكل IP
// ============================================================

export async function GET() {
  const authed = await isLmAuthed()
  if (authed) {
    // صيانة خفيفة مع كل فتح للوحة: حذف أحداث التحقق الأقدم من 90 يومًا
    try {
      await pruneVerifyEvents()
    } catch {
      /* تجاهل */
    }
  }
  return NextResponse.json({ authed })
}

export async function POST(req: NextRequest) {
  try {
    // حماية من تخمين كلمة المرور
    sweepIfNeeded()
    const rl = rateLimit(`lm-login:${clientIp(req)}`, 5, 10 * 60000)
    if (!rl.ok) {
      const mins = Math.max(1, Math.ceil(rl.retryAfterSec / 60))
      return NextResponse.json(
        { error: `محاولات كثيرة — أعد المحاولة بعد ${mins} دقيقة` },
        { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
      )
    }

    const body = await req.json().catch(() => ({}))
    const password = String(body?.password ?? '')
    if (!password) {
      return NextResponse.json({ error: 'أدخل كلمة المرور' }, { status: 400 })
    }
    const check = await checkAdminPassword(password)
    if (check.lockedMinutes) {
      return NextResponse.json(
        { error: `الدخول مقفول مؤقتًا بسبب محاولات خاطئة كثيرة، أعد المحاولة بعد ${check.lockedMinutes} دقيقة` },
        { status: 429 }
      )
    }
    if (!check.ok) {
      return NextResponse.json({ error: 'كلمة المرور غير صحيحة' }, { status: 401 })
    }
    await setLmSession(check.passwordHash)
    resetRateLimit(`lm-login:${clientIp(req)}`)
    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error('[lm/session] login failed:', e)
    // كود Prisma التشخيصي (P2024 مهلة اتصال، P1012 رابط خاطئ…) — يساعد في تشخيص أي مشكلة إنتاج
    const err = e as { code?: unknown; errorCode?: unknown }
    const code =
      typeof err?.code === 'string'
        ? err.code
        : typeof err?.errorCode === 'string'
          ? err.errorCode
          : undefined
    return NextResponse.json(
      { error: 'حدث خطأ غير متوقع — أعد المحاولة بعد لحظات', code },
      { status: 500 }
    )
  }
}

export async function DELETE() {
  await clearLmSession()
  return NextResponse.json({ ok: true })
}
