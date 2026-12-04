"use client";

import { useState } from "react";
import Link from "next/link";
import type { AppCardItem, AppGroupKey } from "@/app/lib/app-catalog";
import { AppIcon } from "@/app/components/AppIcon";

type GroupDef = {
  key: AppGroupKey;
  label: string;
  badge: string;
  desc: string;
};

function GroupGlyph({ groupKey }: { groupKey: AppGroupKey }) {
  if (groupKey === "operations") {
    return (
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
        <rect x="3" y="4" width="18" height="16" rx="3" />
        <path d="M7 9h10M7 13h6M7 17h4" strokeLinecap="round" />
      </svg>
    );
  }
  if (groupKey === "tools") {
    return (
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
        <rect x="3" y="3" width="8" height="8" rx="2" />
        <rect x="13" y="3" width="8" height="8" rx="2" />
        <rect x="3" y="13" width="8" height="8" rx="2" />
        <circle cx="17" cy="17" r="4" />
      </svg>
    );
  }
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
      <circle cx="12" cy="12" r="3" />
      <path
        d="M19.4 15a1.7 1.7 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.82-.33 1.7 1.7 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.7 1.7 0 0 0 9 19.4a1.7 1.7 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .33-1.82 1.7 1.7 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.82.33H9a1.7 1.7 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.51 1.7 1.7 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.33 1.82V9a1.7 1.7 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1Z"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function AppGroupsShowcase({
  groups,
  cards,
  counts,
}: {
  groups: GroupDef[];
  cards: AppCardItem[];
  counts: Record<string, number>;
}) {
  const [activeGroup, setActiveGroup] = useState<AppGroupKey | "all">("all");

  return (
    <>
      <nav className="home-groups home-groups-os" aria-label="Nhóm ứng dụng chính Smart OS">
        {groups.map((g) => {
          const selected = activeGroup === g.key;
          return (
            <button
              key={g.key}
              type="button"
              onClick={() => setActiveGroup((prev) => (prev === g.key ? "all" : g.key))}
              className={`home-group-tab home-group-tile ${selected ? "is-selected" : ""}`}
              aria-pressed={selected}
            >
              <span className="group-tile-icon">
                <GroupGlyph groupKey={g.key} />
              </span>
              <span className="group-tile-label">{g.label}</span>
              <small>{selected ? "Đang lọc · Xem tất cả" : g.badge}</small>
            </button>
          );
        })}
      </nav>

      <div className="quick-glass-row" aria-label="Lối tắt điều hành nhanh">
        <a href="#smart-dashboard" className="quick-glass-tile">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
            <path d="M4 19h16M7 15v-4M12 15V7M17 15v-6" strokeLinecap="round" />
          </svg>
          <span>Bảng điều hành</span>
        </a>
        <a href="#live-widgets" className="quick-glass-tile">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
            <rect x="3" y="5" width="18" height="16" rx="2.5" />
            <path d="M16 3v4M8 3v4M3 10h18" strokeLinecap="round" />
          </svg>
          <span>Lịch &amp; Thời tiết</span>
        </a>
        <Link href="/dashboard/assistant" className="quick-glass-tile">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
            <path d="M12 3l2.2 5.2L19.5 10l-5.3 1.8L12 17l-2.2-5.2L4.5 10l5.3-1.8L12 3z" strokeLinejoin="round" />
          </svg>
          <span>Trợ lý AI</span>
        </Link>
      </div>

      {groups.map((group) => {
        const items = cards.filter((c) => c.group === group.key);
        const hidden = activeGroup !== "all" && activeGroup !== group.key;
        return (
          <section
            id={group.key}
            key={group.key}
            className="group-section"
            hidden={hidden}
          >
            <div className="group-header">
              <div>
                <h2>{group.label}</h2>
                <p className="muted">{group.desc}</p>
              </div>
              <span className="pill">{group.badge}</span>
            </div>

            <div className="modulegrid-3d">
              {items.map((item) => {
                const count = item.countKey ? counts[item.countKey] : null;
                return (
                  <Link key={item.key} href={item.href} className={`card-3d ${item.theme}`}>
                    <span className="card-3d-bg" aria-hidden="true" />
                    <span className="card-3d-shine" aria-hidden="true" />
                    <div className="card-3d-top">
                      <span className="card-3d-icon">
                        <AppIcon name={item.icon} size={23} />
                      </span>
                      {count !== null && count !== undefined && (
                        <span className="card-3d-count num-tabular">{count} hồ sơ</span>
                      )}
                    </div>
                    <div className="card-3d-body">
                      <h3>{item.title}</h3>
                      <p>{item.subtitle}</p>
                    </div>
                    <div className="card-3d-foot">
                      <span>Mở toàn màn hình</span>
                      <span className="motion-card-version">8.0 OS</span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        );
      })}
    </>
  );
}
