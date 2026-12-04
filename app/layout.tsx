import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./pwa.css";

export const metadata: Metadata = {
  title: "HÀ KHÊ AI 8.0 · Smart Digital Ecosystem",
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

const themeScript = `try{var m=localStorage.getItem('hakhe-theme')||'auto';var t=m==='auto'?(window.matchMedia&&window.matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'):m;document.documentElement.dataset.theme=t;document.documentElement.dataset.themeMode=m;var ts=localStorage.getItem('hakhe-text-scale');if(ts==='lg')document.documentElement.dataset.textScale='lg';var ec=localStorage.getItem('hakhe-eco');if(ec==='on')document.documentElement.dataset.eco='on';}catch(e){}`;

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
