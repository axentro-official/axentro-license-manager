// ============================================================
// AXENTRO® — الشعار الرسمي الموحد (أيقونة + كلمة)
// نفس SVG موقع axentro.site بالظبط
// inline-flex عشان يتوسّط تلقائيًا داخل أي حاوية text-center
// (يصلح مشكلة الإزاحة في شاشة الدخول وشاشات التحميل)
// ============================================================

export function AxentroLogo({ className = 'h-6 w-6' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`${className} fill-ax-accent transition-transform duration-300 group-hover:rotate-10`}
    >
      <path d="M12 2L2 7l10 5 10-5-10-5zm0 13.5L2 10.5v6.5l10 5 10-5v-6.5l-10 5z" />
    </svg>
  )
}

export default function Wordmark({
  iconSize = 'h-6 w-6',
  textSize = 'text-2xl',
}: {
  iconSize?: string
  textSize?: string
}) {
  return (
    <p
      className={`group inline-flex items-center gap-2.5 font-display font-bold tracking-[-0.5px] text-white ${textSize}`}
      dir="ltr"
    >
      <AxentroLogo className={iconSize} />
      AXENTRO
    </p>
  )
}
