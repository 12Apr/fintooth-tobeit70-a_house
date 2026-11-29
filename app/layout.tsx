import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ToastProvider } from "@/components/ui/toast";
export const metadata: Metadata = {
  title: { default: "FinTooth — ดูแลฟัน ปรึกษาหมอ ได้ในที่เดียว", template: "%s · FinTooth" },
  description: "Passport สุขภาพฟัน ปรึกษาทันตแพทย์ออนไลน์ และค้นหาคลินิกใกล้คุณ",
  icons: { icon: "/icon.png", apple: "/logo.png" }, robots: { index: false, follow: false },
};
export const viewport: Viewport = { themeColor: "#6a3cae", width: "device-width", initialScale: 1, viewportFit: "cover" };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th"><head>
      <link rel="preconnect" href="https://fonts.googleapis.com" /><link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Thai:wght@400;500;600;700&display=swap" />
    </head><body><ToastProvider>{children}</ToastProvider></body></html>
  );
}
