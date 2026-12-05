import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { signOut } from "@/actions";
import { SmartDesignControls } from "@/app/components/SmartDesignControls";
import { SmartCommandPalette } from "@/app/components/SmartCommandPalette";
import { SmartNotificationBell } from "@/app/components/SmartNotificationBell";
import { MobileBottomNav, SidebarNav } from "@/app/components/SidebarNav";

const groups: [string, [string, string, string][]][] = [
  ["TỔNG QUAN", [["▦", "Tổng quan", "/dashboard"]]],
  [
    "QUẢN LÝ",
    [
      ["♟", "Quân sự", "/dashboard/military"],
      ["⌂", "Hộ gia đình", "/dashboard/households"],
      ["★", "Đoàn thanh niên", "/dashboard/youth"],
      ["▤", "Hồ sơ đất đai", "/dashboard/land"],
    ],
  ],
  [
    "TRUYỀN THÔNG & CÔNG CỤ",
    [
      ["◎", "Mạng xã hội", "/dashboard/social"],
      ["◷", "Nội dung & lịch đăng", "/dashboard/socialposts"],
      ["▧", "Văn bản – báo cáo", "/dashboard/documents"],
      ["✦", "Trợ lý AI", "/dashboard/assistant"],
    ],
  ],
];

const mobileLinks = [
  { icon: "▦", label: "Trang chủ", href: "/dashboard" },
  { icon: "⌂", label: "Hộ dân", href: "/dashboard/households" },
  { icon: "AI", label: "Trợ lý", href: "/dashboard/assistant", isOrb: true },
  { icon: "♟", label: "Quân sự", href: "/dashboard/military" },
  { icon: "⚙", label: "Hệ thống", href: "/dashboard/settings" },
];

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) redirect("/login");

  return (
    <div className="shell">
      <a href="#main-content" className="skip-link">
        Chuyển tới nội dung chính
      </a>
      <aside className="sidebar">
        <div className="brand" translate="no">HÀ KHÊ AI</div>
        <div className="subbrand">HỆ SINH THÁI QUẢN LÝ THÔN THÔNG MINH</div>
        <SidebarNav groups={groups} />
        <Link href="/dashboard/settings" className="sidebar-settings-link">
          <span aria-hidden="true">⚙</span>
          <span>Bảo mật, sao lưu &amp; cài đặt</span>
        </Link>
        <div className="sidebar-version" translate="no">8.0 SMART OS</div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="topbar-left">
            <span className="topbar-badge" translate="no">HÀ KHÊ AI 8.0</span>
            <span className="topbar-title">Smart Command Center</span>
          </div>
          <div className="topbar-actions">
            <SmartCommandPalette />
            <SmartNotificationBell role={user.role} />
            <SmartDesignControls />
            <span className="user-pill">
              {user.displayName} · {user.role}
            </span>
            <form action={signOut}>
              <button className="btn secondary" style={{ padding: "8px 12px" }}>
                Đăng xuất
              </button>
            </form>
          </div>
        </header>
        <main id="main-content" className="content">{children}</main>
      </div>

      <MobileBottomNav items={mobileLinks} />
    </div>
  );
}
