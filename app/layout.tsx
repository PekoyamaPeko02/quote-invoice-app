import type { Metadata, Viewport } from "next";
import { Toaster } from "sonner";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "ออกเอกสาร", template: "%s · ออกเอกสาร" },
  description: "ระบบออกใบเสนอราคา ใบวางบิล และใบเสร็จรับเงิน",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#f6f3ef" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Thai:wght@300;400;500;600&family=Prompt:wght@300;400;500;600&family=Sarabun:wght@300;400;600;700&family=Kanit:wght@300;400;500;600&display=swap"
        />
      </head>
      <body className="antialiased">
        {children}
        <Toaster position="bottom-center" richColors closeButton toastOptions={{ style: { fontFamily: "var(--font-sans)" } }} />
      </body>
    </html>
  );
}
