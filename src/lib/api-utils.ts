import { NextResponse } from 'next/server'
import { SUPER_ADMIN_CODE } from '@/lib/config'

/** خطأ HTTP مخصص يُستخدم داخل الأقفال الذكية وينتقل للاستجابة مباشرة */
export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export function handleApiError(e: unknown): NextResponse {
  if (e instanceof ApiError) {
    return NextResponse.json({ error: e.message }, { status: e.status })
  }
  console.error('[api] unexpected error:', e)
  return NextResponse.json({ error: 'حدث خطأ غير متوقع، حاول مرة أخرى' }, { status: 500 })
}

export function requireAdminCode(code: unknown): void {
  if (code !== SUPER_ADMIN_CODE) {
    throw new ApiError(401, 'كود الأدمن غير صحيح')
  }
}
