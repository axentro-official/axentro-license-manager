import { cookies } from 'next/headers'
import { LM_COOKIE, createSessionToken, isValidSessionToken, getLmSetting } from '@/lib/lm'

const COOKIE_OPTS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict' as const,
  path: '/',
  maxAge: 7 * 86400,
}

export async function isLmAuthed(): Promise<boolean> {
  const store = await cookies()
  const token = store.get(LM_COOKIE)?.value
  if (!token) return false
  const setting = await getLmSetting()
  return isValidSessionToken(token, setting.passwordHash)
}

export async function setLmSession(passwordHash?: string): Promise<void> {
  const store = await cookies()
  const hash = passwordHash ?? (await getLmSetting()).passwordHash
  store.set(LM_COOKIE, createSessionToken(hash), COOKIE_OPTS)
}

export async function clearLmSession(): Promise<void> {
  const store = await cookies()
  store.delete(LM_COOKIE)
}
