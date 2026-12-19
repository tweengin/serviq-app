import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { PwaRegister } from "@/components/pwa/PwaRegister";
import { TopProgressBar } from "@/components/layout/TopProgressBar";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin", "latin-ext"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "SERVIQ — Akıllı Servis, Güvenli Yolculuk",
    template: "%s | SERVIQ",
  },
  description:
    "Türkiye'nin B2B2C Dijital Araç Geçmişi Ağı. Plaka ve şase gizli, gizlilik odaklı mimariyle fotoğraf kanıtlı servis ve bakım geçmişi.",
  applicationName: "SERVIQ",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "SERVIQ",
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png?v=2", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png?v=2", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/icons/apple-touch-icon.png?v=2", sizes: "180x180", type: "image/png" },
    ],
    shortcut: "/icons/icon-192.png?v=2",
  },
};

export const viewport: Viewport = {
  themeColor: "#101A2B",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr" className={plusJakarta.variable}>
      <body className="min-h-screen bg-cloud text-navy antialiased selection:bg-electric selection:text-white">
        <Suspense fallback={null}>
          <TopProgressBar />
        </Suspense>
        <PwaRegister />
        {children}
      </body>
    </html>
  );
}
