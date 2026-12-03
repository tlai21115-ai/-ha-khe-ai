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
      <nav className="home-groups" aria-label="Nhóm ứng dụng chính">
        {groups.map((g) => {
          const selected = activeGroup === g.key;
          return (
            <button
              key={g.key}
              type="button"
              onClick={() => setActiveGroup((prev) => (prev === g.key ? "all" : g.key))}
              className={`home-group-tab ${selected ? "is-selected" : ""}`}
              aria-pressed={selected}
            >
              <span>{g.label}</span>
              <small>{selected ? "Đang lọc · Nhấn để xem tất cả" : g.badge}</small>
            </button>
          );
        })}
      </nav>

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
                        <span className="card-3d-count">{count} hồ sơ</span>
                      )}
                    </div>
                    <div className="card-3d-body">
                      <h3>{item.title}</h3>
                      <p>{item.subtitle}</p>
                    </div>
                    <div className="card-3d-foot">
                      <span>Mở toàn màn hình →</span>
                      <span className="motion-card-version">3.1 UI</span>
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
