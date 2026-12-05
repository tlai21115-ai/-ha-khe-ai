"use client";

import { useEffect, useRef, useState } from "react";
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
  const [faceStep, setFaceStep] = useState(0);
  const [autoSpin, setAutoSpin] = useState(false);
  const dragStartX = useRef<number | null>(null);

  const faceCount = Math.max(1, groups.length);
  const activeFaceIdx = ((faceStep % faceCount) + faceCount) % faceCount;

  useEffect(() => {
    if (!autoSpin) return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (reduced || document.documentElement.dataset.eco === "on") {
      setAutoSpin(false);
      return;
    }
    const timer = window.setInterval(() => {
      if (!document.hidden && document.documentElement.dataset.eco !== "on") {
        setFaceStep((s) => s + 1);
      }
    }, 4500);
    return () => window.clearInterval(timer);
  }, [autoSpin]);

  function selectGroup(groupKey: AppGroupKey, idx: number) {
    setFaceStep(idx);
    setActiveGroup((prev) => (prev === groupKey ? "all" : groupKey));
  }

  function rotateBy(delta: number) {
    setFaceStep((prev) => {
      const next = prev + delta;
      const idx = ((next % faceCount) + faceCount) % faceCount;
      if (activeGroup !== "all" && groups[idx]) {
        setActiveGroup(groups[idx].key);
      }
      return next;
    });
  }

  return (
    <>
      {/* Khối Ứng dụng Đa diện 3D tương tác chạm / vuốt / xoay */}
      <section className="poly-stage-card glass-panel" aria-label="Ứng dụng đa diện 3D và lối tắt nhập liệu nhanh">
        <div className="poly-stage-head">
          <div>
            <span className="widget-eyebrow">ỨNG DỤNG ĐA DIỆN 3D · SPATIAL PRISM 8.0</span>
            <h2 className="poly-stage-title">Xoay đa diện 3 nhóm ứng dụng</h2>
          </div>
          <div className="toolbar-row">
            <button
              type="button"
              className="btn secondary poly-ctrl-btn"
              onClick={() => rotateBy(-1)}
              aria-label="Xoay đa diện sang mặt trước"
            >
              ◀ Xoay trái
            </button>
            <button
              type="button"
              className="btn secondary poly-ctrl-btn"
              onClick={() => rotateBy(1)}
              aria-label="Xoay đa diện sang mặt tiếp theo"
            >
              Xoay phải ▶
            </button>
            <button
              type="button"
              className={`btn secondary poly-ctrl-btn ${autoSpin ? "is-accent" : ""}`}
              onClick={() => setAutoSpin((v) => !v)}
              aria-pressed={autoSpin}
            >
              {autoSpin ? "Dừng xoay 3D" : "Tự xoay 3D"}
            </button>
          </div>
        </div>

        <div className="poly-stage-layout">
          <div
            className="poly-viewport"
            onPointerDown={(e) => {
              dragStartX.current = e.clientX;
            }}
            onPointerUp={(e) => {
              if (dragStartX.current === null) return;
              const dx = e.clientX - dragStartX.current;
              dragStartX.current = null;
              if (Math.abs(dx) > 36) rotateBy(dx < 0 ? 1 : -1);
            }}
            onPointerCancel={() => {
              dragStartX.current = null;
            }}
          >
            <div
              className="poly-prism"
              style={{ transform: `rotateY(${-faceStep * 120}deg)` }}
            >
              {groups.map((g, idx) => {
                const faceItems = cards.filter((c) => c.group === g.key).slice(0, 4);
                const isFront = activeFaceIdx === idx;
                return (
                  <div
                    key={g.key}
                    className={`poly-face poly-face-${idx} ${isFront ? "is-front" : ""}`}
                  >
                    <div className="poly-face-top">
                      <span className="group-tile-icon">
                        <GroupGlyph groupKey={g.key} />
                      </span>
                      <div>
                        <strong>Mặt {idx + 1} · {g.label}</strong>
                        <small>{g.badge}</small>
                      </div>
                    </div>
                    <div className="poly-face-links">
                      {faceItems.map((item) => (
                        <Link key={item.key} href={item.href} className="poly-mini-link">
                          <span>{item.title}</span>
                          {item.countKey && counts[item.countKey] !== undefined && (
                            <b className="num-tabular">{counts[item.countKey]}</b>
                          )}
                        </Link>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="poly-quick-entry">
            <span className="widget-eyebrow">NHẬP LIỆU NHANH CHÓNG</span>
            <p className="muted" style={{ margin: "4px 0 10px", fontSize: 13 }}>
              Mở thẳng khung nhập mới &amp; bảng nhập nhanh nhiều dòng (Excel, Word .docx, PDF, ZIP, Clipboard, OCR).
            </p>
            <div className="poly-entry-grid">
              <Link href="/dashboard/households#record-form" className="quick-glass-tile">
                <span>+ Nhập nhanh Hộ dân</span>
              </Link>
              <Link href="/dashboard/military#record-form" className="quick-glass-tile">
                <span>+ Nhập nhanh Quân sự</span>
              </Link>
              <Link href="/dashboard/land#record-form" className="quick-glass-tile">
                <span>+ Nhập nhanh Đất đai</span>
              </Link>
              <Link href="/dashboard/documents#record-form" className="quick-glass-tile">
                <span>+ Nhập nhanh Văn bản</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      <nav className="home-groups home-groups-os" aria-label="Nhóm ứng dụng chính Smart OS">
        {groups.map((g, idx) => {
          const selected = activeGroup === g.key;
          return (
            <button
              key={g.key}
              type="button"
              onClick={() => selectGroup(g.key, idx)}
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
                  <Link key={item.key} href={item.href} className={`card-3d card-facet-3d ${item.theme}`}>
                    <span className="card-3d-bg" aria-hidden="true" />
                    <span className="card-3d-shine" aria-hidden="true" />
                    <span className="card-facet-prism" aria-hidden="true" />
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
                      <span className="motion-card-version">3D · 8.0</span>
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
