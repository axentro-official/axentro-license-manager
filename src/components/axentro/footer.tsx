'use client'

// ============================================================
// AXENTRO® — الفوتر الرسمي الموحد
// يُستخدم في كل برامج وخدمات Axentro بدون تعديل
// ─────────────────────────────────────────────
// • لوحة إدارة التراخيص (صفحتك الخاصة):
//     <AxentroFooter />
// • برامج العملاء (زجاجه هوم وغيرها):
//     <AxentroFooter qr />
//     ↳ يظهر QR يفتح https://axentro.site/links.html
//       مع عبارة "Scan Me > Click On Me"
// ─────────────────────────────────────────────
// الهوية من الموقع الرسمي: #0a0a0c + ليموني #9fff00 + Outfit/Inter
// ============================================================

import Image from 'next/image'

const AXENTRO_LINKS_URL = 'https://axentro.site/links.html'

// سنة الحقوق تتحدث تلقائيًا حسب السنة الحالية
const CURRENT_YEAR = new Date().getFullYear()

export default function AxentroFooter({ qr = false }: { qr?: boolean }) {
  return (
    <footer
      className="mt-auto w-full border-t border-white/10 bg-ax-black px-4 pt-6 text-center"
      style={{ paddingBottom: 'calc(2rem + env(safe-area-inset-bottom))' }}
    >
      {/* سطر الحقوق الرسمي — مطابق للفوتر الرسمي حرفيًا */}
      <p className="font-display text-[13px] tracking-wide text-neutral-400 sm:text-sm" dir="ltr">
        Axentro – All Rights Reserved · Powered By{' '}
        <span className="font-bold text-ax-accent">Axentro</span> {CURRENT_YEAR} ©
      </p>

      {/* كتلة QR — لبرامج العملاء فقط (تُخفى في لوحة المالك) */}
      {qr ? (
        <div className="mt-5 flex flex-col items-center gap-2.5">
          <a
            href={AXENTRO_LINKS_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="صفحة التواصل مع Axentro"
            title="تواصل مع Axentro"
            className="block rounded-2xl bg-white p-1.5 shadow-[0_0_24px_rgba(159,255,0,0.18)] transition-transform duration-300 hover:scale-105"
          >
            <Image
              src="/qr.png"
              alt="QR Code — صفحة تواصل Axentro"
              width={84}
              height={84}
              className="rounded-xl"
              priority={false}
            />
          </a>
          <p className="font-display text-sm font-black tracking-wide text-ax-accent" dir="ltr">
            Scan Me &gt; Click On Me
          </p>
        </div>
      ) : null}
    </footer>
  )
}
