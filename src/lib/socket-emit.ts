import { INTERNAL_SOCKET_TOKEN, SOCKET_EMIT_URL } from '@/lib/config'

/**
 * بث حدث لحظي عبر خدمة الويب سوكيت الداخلية (منفذ 3004)
 * لا يفشل أي عملية أساسية لو فشل البث - فقط يسجل الخطأ
 */
export async function emitTo(
  room: string,
  event: string,
  data: unknown
): Promise<void> {
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 2000)
    const res = await fetch(SOCKET_EMIT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ room, event, data, token: INTERNAL_SOCKET_TOKEN }),
      signal: controller.signal,
      cache: 'no-store',
    })
    clearTimeout(timer)
    if (!res.ok) {
      console.error(`[socket-emit] failed ${room}/${event}: HTTP ${res.status}`)
    }
  } catch (err) {
    console.error(`[socket-emit] error ${room}/${event}:`, err)
  }
}

/** بث موازٍ لمجموعة أحداث */
export async function emitMany(
  items: Array<{ room: string; event: string; data: unknown }>
): Promise<void> {
  await Promise.all(items.map((i) => emitTo(i.room, i.event, i.data)))
}
