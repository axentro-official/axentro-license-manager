'use client'

// ============================================================
// أصوات النظام عبر Web Audio API (بدون ملفات صوتية)
// ============================================================

let ctx: AudioContext | null = null

function getCtx(): AudioContext | null {
  try {
    if (!ctx) {
      const AC =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext
      if (!AC) return null
      ctx = new AC()
    }
    if (ctx.state === 'suspended') void ctx.resume()
    return ctx
  } catch {
    return null
  }
}

function tone(
  freq: number,
  start: number,
  duration: number,
  type: OscillatorType = 'sine',
  gain = 0.18
) {
  const c = getCtx()
  if (!c) return
  const osc = c.createOscillator()
  const g = c.createGain()
  osc.type = type
  osc.frequency.value = freq
  g.gain.setValueAtTime(0, c.currentTime + start)
  g.gain.linearRampToValueAtTime(gain, c.currentTime + start + 0.02)
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + start + duration)
  osc.connect(g).connect(c.destination)
  osc.start(c.currentTime + start)
  osc.stop(c.currentTime + start + duration + 0.05)
}

/** جرس شاشة الانتظار: "الرقم X إلى النافذة Y" */
export function playCallChime(): void {
  tone(880, 0, 0.18, 'sine', 0.22)
  tone(1174.7, 0.18, 0.22, 'sine', 0.22)
  tone(1568, 0.4, 0.35, 'sine', 0.2)
}

/** نغمة التنبيه الذكي للعميل: اقترب دورك */
export function playApproachAlert(): void {
  tone(1046.5, 0, 0.15, 'triangle', 0.2)
  tone(1046.5, 0.25, 0.15, 'triangle', 0.2)
  tone(1318.5, 0.5, 0.3, 'triangle', 0.22)
}

/** نغمة "دورك الآن!" */
export function playTurnNow(): void {
  tone(784, 0, 0.16, 'square', 0.14)
  tone(988, 0.16, 0.16, 'square', 0.14)
  tone(1175, 0.32, 0.16, 'square', 0.14)
  tone(1568, 0.48, 0.4, 'square', 0.16)
}

/** اهتزاز الموبايل */
export function vibrate(pattern: number[] = [200, 100, 200]): void {
  try {
    if ('vibrate' in navigator) navigator.vibrate(pattern)
  } catch {
    /* تجاهل */
  }
}

/** إشعار متصفح (يظهر حتى لو التطبيق في الخلفية) */
export async function ensureNotificationPermission(): Promise<boolean> {
  try {
    if (!('Notification' in window)) return false
    if (Notification.permission === 'granted') return true
    if (Notification.permission === 'denied') return false
    const res = await Notification.requestPermission()
    return res === 'granted'
  } catch {
    return false
  }
}

export function showNotification(title: string, body: string): void {
  try {
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(title, { body, icon: '/logo.svg', badge: '/logo.svg' })
    }
  } catch {
    /* تجاهل */
  }
}
