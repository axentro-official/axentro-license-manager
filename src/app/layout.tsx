import type { Metadata, Viewport } from "next";
import { preload } from "react-dom";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import ConsoleNotice from "@/components/axentro/console-notice";

preload("/fonts/cairo-arabic.woff2", { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
preload("/fonts/cairo-latin.woff2", { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
preload("/fonts/outfit-latin.woff2", { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
preload("/fonts/inter-latin.woff2", { as: "font", type: "font/woff2", crossOrigin: "anonymous" });

export const metadata: Metadata = {
  title: "Axentro License Center | منصة إدارة وحماية تراخيص البرامج",
  description:
    "منصة Axentro لإدارة تراخيص البرامج وحمايتها: مفاتيح موحدة، ربط كل ترخيص بجهاز واحد، متابعة لحظية للتفعيل، وتنبيهات تجديد تلقائية بالبريد.",
  applicationName: "Axentro License Center",
  authors: [{ name: "Axentro" }],
  robots: { index: false, follow: false, nocache: true },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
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
        <ConsoleNotice />
      </body>
    </html>
  );
}
