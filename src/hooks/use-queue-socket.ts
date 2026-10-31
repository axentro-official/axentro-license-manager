'use client'

import { useEffect, useRef, useState } from 'react'

type Handler = (data: unknown) => void

/**
 * اتصال ويب سوكيت لحظي بخدمة الطوابير
 * - يصل مباشرة عبر البوابة (XTransformPort=3003)
 * - يعيد الاتصال تلقائيًا
 * - المعالجات محدثة دائمًا بدون إعادة اشتراك
 */
export function useQueueSocket(
  rooms: string[],
  handlers: Record<string, Handler>
): boolean {
  const [connected, setConnected] = useState(false)
  const handlersRef = useRef(handlers)
  handlersRef.current = handlers
  const roomsKey = rooms.join(',')

  useEffect(() => {
    let cancelled = false
    let instance: ReturnType<typeof import('socket.io-client').io> | null = null

    import('socket.io-client').then(({ io }) => {
      if (cancelled) return
      // NEVER use PORT in the URL, always use XTransformPort
      // DO NOT change the path, it is used by Caddy to forward the request
      instance = io('/?XTransformPort=3003', {
        transports: ['websocket', 'polling'],
        forceNew: true,
        reconnection: true,
        reconnectionAttempts: Infinity,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 5000,
        timeout: 10000,
      })

      instance.on('connect', () => {
        setConnected(true)
        if (roomsKey) {
          instance!.emit('subscribe', { rooms: roomsKey.split(',').filter(Boolean) })
        }
      })
      instance.on('disconnect', () => setConnected(false))
      instance.io.on('reconnect', () => {
        if (roomsKey) {
          instance!.emit('subscribe', { rooms: roomsKey.split(',').filter(Boolean) })
        }
      })

      for (const ev of Object.keys(handlersRef.current)) {
        instance.on(ev, (data: unknown) => handlersRef.current[ev]?.(data))
      }
    })

    return () => {
      cancelled = true
      if (instance) {
        (instance as unknown as { disconnect: () => void }).disconnect()
      }
    }
  }, [roomsKey])

  return connected
}
