'use client'

import { useEffect } from 'react'

export default function ConsoleNotice() {
  useEffect(() => {
    try {
      console.log('%cAxentro', 'font:800 28px sans-serif;color:#9fff00;text-shadow:0 0 12px rgba(159,255,0,.5)')
      console.log(
        '%cجميع الحقوق محفوظة © Axentro. منصة إدارة التراخيص وتصميمها وأكوادها ملكية خاصة، ويُمنع نسخها أو إعادة استخدامها بدون إذن كتابي.',
        'font:600 13px sans-serif;color:#d4d4d8'
      )
    } catch {}
  }, [])
  return null
}
