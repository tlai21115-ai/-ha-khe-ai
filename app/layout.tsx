import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./pwa.css";

export const metadata: Metadata = {
  title: "HÀ KHÊ AI · 3.0 PROFESSIONAL",
  applicationName: "HÀ KHÊ AI",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "HÀ KHÊ AI", statusBarStyle: "default" },
  icons: { icon: "/hakhe-icon.svg" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#123c30",
};

const themeScript = `try{var t=localStorage.getItem('hakhe-theme');if(!t||t==='auto'){t=window.matchMedia&&window.matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'}document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
