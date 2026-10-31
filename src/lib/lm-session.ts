import { cookies } from 'next/headers'
import { LM_COOKIE, createSessionToken, isValidSessionToken } from '@/lib/lm'

/** هل المدير مسجّل دخول؟ (فحص الكوكي الموقّع) */
export async function isLmAuthed(): Promise<boolean> {
  const store = await cookies()
  return isValidSessionToken(store.get(LM_COOKIE)?.value)
}

/** إنشاء جلسة بعد نجاح تسجيل الدخول */
export async function setLmSession(): Promise<void> {
  const store = await cookies()
  store.set(LM_COOKIE, createSessionToken(), {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 7 * 86400,
  })
}

/** تسجيل خروج */
export async function clearLmSession(): Promise<void> {
  const store = await cookies()
  store.delete(LM_COOKIE)
}
