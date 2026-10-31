import type { Metadata, Viewport } from "next";
import { Cairo, Outfit, Inter } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";

const cairo = Cairo({
  variable: "--font-cairo",
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700", "800", "900"],
});

// خط العناوين والهوية الرسمي لموقع axentro.site
const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

// خط النصوص اللاتينية الرسمي لموقع axentro.site
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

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
  themeColor: "#0C0A07",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <body
        className={`${cairo.variable} ${outfit.variable} ${inter.variable} font-sans antialiased bg-background text-foreground`}
      >
        {children}
        <Toaster />
      </body>
    </html>
  );
}
