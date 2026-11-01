'use client'

// ============================================================
// AXENTRO® — MaskedKey
// عرض مفتاح الترخيص باحترافية:
// • مخفي افتراضيًا: AX-••••-••••-••••  (البادئة ظاهرة فقط)
// • زر عين: EyeOff ↔ Eye — ضغطة تكشف المفتاح كاملًا
// • onLabelClick اختياري: يجعل نص المفتاح نفسه زرًا (مثل فتح التفاصيل)
// • النسخ في بقية الشاشات يأخذ القيمة الحقيقية حتى وهو مخفي
// يُستخدم في: جدول التراخيص + نافذة الإنشاء + التفاصيل + التجديد + الحذف
// ============================================================

import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { cn } from '@/lib/utils'

/** AX-ABCD-EFGH-JKLM → AX-••••-••••-•••• (يحافظ على البادئة والبنية) */
export function maskKey(key: string): string {
  const parts = key.trim().split('-')
  if (parts.length < 2) return '•'.repeat(Math.min(key.length, 18))
  return [parts[0], ...parts.slice(1).map((p) => '•'.repeat(p.length || 4))].join('-')
}

export function MaskedKey({
  value,
  className,
  buttonClassName,
  title,
  onLabelClick,
  labelTitle,
}: {
  value: string
  className?: string
  buttonClassName?: string
  title?: string
  /** اختياري: يجعل نص المفتاح نفسه زرًا (بدون تداخل أزرار HTML) */
  onLabelClick?: () => void
  labelTitle?: string
}) {
  const [shown, setShown] = useState(false)
  const display = shown ? value : maskKey(value)

  return (
    <span className="inline-flex items-center justify-center gap-1.5" dir="ltr">
      {onLabelClick ? (
        <button
          type="button"
          onClick={onLabelClick}
          title={labelTitle}
          className={cn('tnum cursor-pointer', className)}
        >
          {display}
        </button>
      ) : (
        <span className={cn('tnum', className)}>{display}</span>
      )}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          setShown((s) => !s)
        }}
        aria-label={shown ? 'إخفاء المفتاح' : 'إظهار المفتاح'}
        aria-pressed={shown}
        title={title ?? (shown ? 'إخفاء المفتاح' : 'إظهار المفتاح')}
        className={cn(
          'inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-neutral-400 outline-none transition-colors hover:text-ax-accent focus-visible:text-ax-accent',
          buttonClassName
        )}
      >
        {shown ? (
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
        )}
      </button>
    </span>
  )
}
