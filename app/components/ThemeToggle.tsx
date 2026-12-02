"use client";

import { useEffect, useState } from "react";

export type ThemeMode = "light" | "dark";

export function ThemeToggle() {
  const [theme, setTheme] = useState<ThemeMode>("light");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const sync = () => {
      setTheme(document.documentElement.dataset.theme === "dark" ? "dark" : "light");
    };
    sync();
    setMounted(true);
    window.addEventListener("hakhe-theme-change", sync);
    return () => window.removeEventListener("hakhe-theme-change", sync);
  }, []);

  function toggle() {
    const next: ThemeMode = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("hakhe-theme", next);
    } catch {}
    window.dispatchEvent(new Event("hakhe-theme-change"));
  }

  return (
    <button
      type="button"
      onClick={toggle}
      className="btn secondary theme-btn"
      aria-label={theme === "dark" ? "Chuyển sang chế độ sáng" : "Chuyển sang chế độ tối"}
      title={theme === "dark" ? "Đang ở chế độ tối — Nhấn để chuyển sáng" : "Đang ở chế độ sáng — Nhấn để chuyển tối"}
    >
      <span aria-hidden="true">{mounted ? (theme === "dark" ? "☀" : "☾") : "◐"}</span>
      <span className="theme-btn-text">{mounted ? (theme === "dark" ? "Sáng" : "Tối") : "Giao diện"}</span>
    </button>
  );
}
