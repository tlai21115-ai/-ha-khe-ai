"use client";

import { useEffect, useRef, useState } from "react";
import { ThemeToggle } from "@/app/components/ThemeToggle";

export function SmartDesignControls() {
  const [open, setOpen] = useState(false);
  const [textScale, setTextScale] = useState<"md" | "lg">("md");
  const [eco, setEco] = useState<"off" | "on">("off");
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sync = () => {
      try {
        const ts = localStorage.getItem("hakhe-text-scale");
        const ec = localStorage.getItem("hakhe-eco");
        setTextScale(ts === "lg" ? "lg" : "md");
        setEco(ec === "on" ? "on" : "off");
      } catch {}
    };
    sync();
    window.addEventListener("hakhe-smart-ui-change", sync);
    return () => window.removeEventListener("hakhe-smart-ui-change", sync);
  }, []);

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

  function applyScale(next: "md" | "lg") {
    setTextScale(next);
    document.documentElement.dataset.textScale = next;
    try {
      localStorage.setItem("hakhe-text-scale", next);
    } catch {}
    window.dispatchEvent(new Event("hakhe-smart-ui-change"));
  }

  function applyEco(next: "off" | "on") {
    setEco(next);
    document.documentElement.dataset.eco = next;
    try {
      localStorage.setItem("hakhe-eco", next);
    } catch {}
    window.dispatchEvent(new Event("hakhe-smart-ui-change"));
  }

  return (
    <div ref={wrapRef} className="smart-popover-wrap">
      <button
        type="button"
        className={`btn secondary smart-icon-btn ${eco === "on" || textScale === "lg" ? "is-accent" : ""}`}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="Tùy chỉnh Giao diện thông minh (Sáng/Tối, Cỡ chữ, Smart Eco)"
        title="Giao diện thông minh & Smart Eco"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" strokeLinecap="round" />
        </svg>
        <span className="smart-btn-label">Giao diện</span>
      </button>

      {open && (
        <div className="smart-popover glass-panel" role="dialog" aria-label="Cài đặt Giao diện thông minh">
          <div className="smart-pop-head">
            <strong>Giao diện thông minh 8.0</strong>
            <span className="widget-chip">Smart Design</span>
          </div>

          <div className="smart-pop-group">
            <span className="smart-pop-label">Chế độ màu sắc</span>
            <ThemeToggle variant="segmented" />
          </div>

          <div className="smart-pop-group">
            <span className="smart-pop-label">Cỡ chữ hiển thị</span>
            <div className="theme-segmented" role="group" aria-label="Chọn cỡ chữ hiển thị">
              <button
                type="button"
                className={textScale === "md" ? "is-active" : undefined}
                aria-pressed={textScale === "md"}
                onClick={() => applyScale("md")}
              >
                Chuẩn (100%)
              </button>
              <button
                type="button"
                className={textScale === "lg" ? "is-active" : undefined}
                aria-pressed={textScale === "lg"}
                onClick={() => applyScale("lg")}
              >
                Lớn (112%)
              </button>
            </div>
          </div>

          <div className="smart-pop-group">
            <span className="smart-pop-label">Smart Eco (Tiết kiệm pin &amp; hiệu suất)</span>
            <div className="theme-segmented" role="group" aria-label="Chế độ tiết kiệm năng lượng Smart Eco">
              <button
                type="button"
                className={eco === "off" ? "is-active" : undefined}
                aria-pressed={eco === "off"}
                onClick={() => applyEco("off")}
              >
                Đầy đủ 3D
              </button>
              <button
                type="button"
                className={eco === "on" ? "is-active" : undefined}
                aria-pressed={eco === "on"}
                onClick={() => applyEco("on")}
              >
                Smart Eco
              </button>
            </div>
            <small className="muted">
              Smart Eco giảm hiệu ứng kính mờ &amp; chuyển động nền khi dùng pin yếu hoặc thiết bị cũ.
            </small>
          </div>
        </div>
      )}
    </div>
  );
}
