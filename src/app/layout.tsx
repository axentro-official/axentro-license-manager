import type { Metadata, Viewport } from "next";
import { preload } from "react-dom";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";

// الخطوط الرسمية مستضافة محليًا (public/fonts) — بدون اعتماد على Google Fonts
// تعريفات @font-face و --font-* موجودة في globals.css
preload("/fonts/cairo-arabic.woff2", { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
preload("/fonts/cairo-latin.woff2", { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
preload("/fonts/outfit-latin.woff2", { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
preload("/fonts/inter-latin.woff2", { as: "font", type: "font/woff2", crossOrigin: "anonymous" });

export const metadata: Metadata = {
  title: "Axentro — منصة إدارة الطوابير والتراخيص الذكية",
  description:
    "Axentro: منصة سحابية موحدة تنظّم طوابير العيادات والمختبرات ومكاتب الخدمة (حجز فوري بـ QR، وقت انتظار فعلي، تنبيه ذكي) + لوحة إدارة تراخيص كل مشاريع Axentro بمفتاح موحد وقفل بصمة الجهاز.",
  keywords: [
    "Axentro",
    "إدارة الطوابير",
    "حجز لحظي",
    "تذاكر رقمية",
    "إدارة التراخيص",
    "تراخيص برامج",
    "طابور ذكي",
  ],
  authors: [{ name: "Axentro" }],
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#0C0A07",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl" className="dark" suppressHydrationWarning>
      <body className="font-sans antialiased bg-background text-foreground">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
