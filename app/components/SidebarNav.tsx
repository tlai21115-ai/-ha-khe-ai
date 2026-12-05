"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type NavGroup = [string, [string, string, string][]];

export function SidebarNav({ groups }: { groups: NavGroup[] }) {
  const pathname = usePathname();
  return (
    <nav className="nav" aria-label="Điều hướng chính">
      {groups.map(([label, items]) => (
        <div key={label}>
          <div className="navlabel">{label}</div>
          {items.map(([icon, name, url]) => {
            const active =
              url === "/dashboard"
                ? pathname === "/dashboard"
                : pathname === url || pathname.startsWith(`${url}/`);
            return (
              <Link key={url} href={url} className={active ? "active" : undefined}>
                <span aria-hidden="true">{icon}</span>
                <span>{name}</span>
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

export function MobileBottomNav({
  items,
}: {
  items: { icon: string; label: string; href: string; isOrb?: boolean }[];
}) {
  const pathname = usePathname();
  return (
    <nav className="mobile-bottom-nav" aria-label="Điều hướng nhanh di động">
      {items.map((item) => {
        const active =
          item.href === "/dashboard"
            ? pathname === "/dashboard"
            : pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`${active ? "active" : ""} ${item.isOrb ? "mbn-orb-link" : ""}`.trim()}
          >
            <span className={item.isOrb ? "mbn-orb" : "mbn-icon"} aria-hidden="true">
              {item.icon}
            </span>
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
