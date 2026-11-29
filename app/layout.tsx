import type { Metadata, Viewport } from "next";
import "./globals.css";
export const metadata: Metadata = {
 title: "HÀ KHÊ AI",
 applicationName: "HÀ KHÊ AI",
 appleWebApp: { capable: true, title: "HÀ KHÊ AI", statusBarStyle: "default" },
 icons: { icon: "/hakhe-icon.svg" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#166534" };
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="vi"><body>{children}</body></html>}
