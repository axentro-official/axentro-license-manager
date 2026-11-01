'use client'

// ============================================================
// AXENTRO® — SecretInput
// خانة إدخال كلمة سر موحّدة باحترافية كاملة:
// • قناع افتراضي (••••) + زر عين للإظهار/الإخفاء
// • الأيقونة تتقلب بين EyeOff (مخفي) و Eye (ظاهر)
// • تدعم RTL وتعمل مع كل خصائص shadcn Input القياسية
// تُستخدم في: تسجيل الدخول + تغيير كلمة المرور
// ============================================================

import * as React from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

type SecretInputProps = Omit<React.ComponentProps<'input'>, 'type'> & {
  /** اجعل القيمة ظاهرة افتراضيًا (نادر الاستخدام) */
  defaultVisible?: boolean
}

const SecretInput = React.forwardRef<HTMLInputElement, SecretInputProps>(
  ({ className, defaultVisible = false, ...props }, ref) => {
    const [visible, setVisible] = React.useState(defaultVisible)
    const canToggle = String(props.value ?? '').length > 0 || visible

    return (
      <div className="relative w-full">
        <Input
          ref={ref}
          type={visible ? 'text' : 'password'}
          className={cn('pe-11', className)}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          tabIndex={canToggle ? 0 : -1}
          aria-label={visible ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
          aria-pressed={visible}
          title={visible ? 'إخفاء' : 'إظهار'}
          className="absolute inset-y-0 end-0 flex w-11 cursor-pointer items-center justify-center text-neutral-400 outline-none transition-colors hover:text-ax-accent focus-visible:text-ax-accent disabled:cursor-not-allowed disabled:opacity-50"
          disabled={props.disabled}
        >
          {visible ? (
            <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <EyeOff className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
        </button>
      </div>
    )
  }
)
SecretInput.displayName = 'SecretInput'

export { SecretInput }
