"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { getLunarInfo } from "@/app/lib/lunar";

type NoticeItem = {
  id: string;
  title: string;
  desc: string;
  href: string;
  tag: string;
};

export function SmartNotificationBell({ role }: { role: string }) {
  const [open, setOpen] = useState(false);
  const [readIds, setReadIds] = useState<string[]>([]);
  const wrapRef = useRef<HTMLDivElement>(null);

  const notices: NoticeItem[] = useMemo(() => {
    const now = new Date();
    const fmt = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Ho_Chi_Minh",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    const parts = Object.fromEntries(fmt.formatToParts(now).map((p) => [p.type, p.value]));
    const lunar = getLunarInfo(Number(parts.day), Number(parts.month), Number(parts.year));

    const items: NoticeItem[] = [
      {
        id: `lunar-${lunar.day}-${lunar.month}`,
        title: lunar.specialDay
          ? `Lịch vạn niên · ${lunar.specialDay}`
          : `Hôm nay ${String(lunar.day).padStart(2, "0")}/${String(lunar.month).padStart(2, "0")} Âm lịch`,
        desc: `Ngày ${lunar.dayCanChi}, năm ${lunar.yearCanChi} · Giờ Hoàng đạo: ${lunar.hoangDao}.`,
        href: "/dashboard#live-widgets",
        tag: "Lịch thôn",
      },
      {
        id: "shortcut-cmd",
        title: "Điều khiển nhanh bằng phím tắt ⌘K",
        desc: "Nhấn Ctrl+K (hoặc ⌘K) để mở bảng ra lệnh nhanh, đổi giao diện hoặc tra cứu tức thì.",
        href: "/dashboard",
        tag: "Smart OS",
      },
    ];

    if (role === "ADMIN") {
      items.push({
        id: "admin-backup",
        title: "Kiểm tra sao lưu định kỳ SHA-256",
        desc: "Tạo bản sao lưu JSON định kỳ và rà soát Nhật ký thao tác để bảo vệ dữ liệu thôn.",
        href: "/dashboard/settings#backup",
        tag: "Bảo mật",
      });
    } else {
      items.push({
        id: "role-info",
        title: `Phiên làm việc vai trò ${role}`,
        desc: "Dữ liệu dân cư được bảo vệ theo phân quyền tối thiểu, không chia sẻ ra ngoài.",
        href: "/dashboard/settings",
        tag: "An toàn",
      });
    }
    return items;
  }, [role]);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const unread = notices.filter((n) => !readIds.includes(n.id)).length;

  return (
    <div ref={wrapRef} className="smart-popover-wrap">
      <button
        type="button"
        className="btn secondary smart-icon-btn notif-btn"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={`Thông báo thông minh (${unread} mục chưa đọc)`}
        title="Thông báo thông minh"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" strokeLinecap="round" />
        </svg>
        {unread > 0 && <span className="notif-badge num-tabular">{unread}</span>}
      </button>

      {open && (
        <div className="smart-popover glass-panel notif-popover" role="dialog" aria-label="Thông báo thông minh">
          <div className="smart-pop-head">
            <strong>Thông báo thông minh</strong>
            {unread > 0 && (
              <button
                type="button"
                className="notif-mark-btn"
                onClick={() => setReadIds(notices.map((n) => n.id))}
              >
                Đánh dấu đã đọc
              </button>
            )}
          </div>
          <ul className="notif-list">
            {notices.map((item) => {
              const isRead = readIds.includes(item.id);
              return (
                <li key={item.id} className={isRead ? "is-read" : undefined}>
                  <Link
                    href={item.href}
                    onClick={() => {
                      setReadIds((prev) => (prev.includes(item.id) ? prev : [...prev, item.id]));
                      setOpen(false);
                    }}
                  >
                    <div className="notif-item-head">
                      <strong>{item.title}</strong>
                      <span className="widget-chip">{item.tag}</span>
                    </div>
                    <p>{item.desc}</p>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
