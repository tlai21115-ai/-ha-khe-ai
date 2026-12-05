"use client";

import { useEffect, useState } from "react";

export type ThemePreference = "light" | "dark" | "auto";

function resolveTheme(pref: ThemePreference): "light" | "dark" {
  if (pref === "auto") {
    return window.matchMedia?.("(prefers-color-scheme: dark)")?.matches ? "dark" : "light";
  }
  return pref;
}

function applyThemePreference(pref: ThemePreference) {
  document.documentElement.dataset.themeMode = pref;
  document.documentElement.dataset.theme = resolveTheme(pref);
  try {
    localStorage.setItem("hakhe-theme", pref);
  } catch {}
  window.dispatchEvent(new Event("hakhe-theme-change"));
}

export function ThemeToggle({ variant = "compact" }: { variant?: "compact" | "segmented" }) {
  const [pref, setPref] = useState<ThemePreference>("auto");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const sync = () => {
      try {
        const stored = localStorage.getItem("hakhe-theme");
        if (stored === "light" || stored === "dark" || stored === "auto") {
          setPref(stored);
          return;
        }
      } catch {}
      const mode = document.documentElement.dataset.themeMode;
      setPref(mode === "light" || mode === "dark" || mode === "auto" ? mode : "auto");
    };
    sync();
    setMounted(true);

    const media = window.matchMedia?.("(prefers-color-scheme: dark)");
    const onSystemChange = () => {
      try {
        if ((localStorage.getItem("hakhe-theme") || "auto") === "auto") {
          document.documentElement.dataset.theme = resolveTheme("auto");
        }
      } catch {}
    };
    media?.addEventListener?.("change", onSystemChange);
    window.addEventListener("hakhe-theme-change", sync);
    return () => {
      media?.removeEventListener?.("change", onSystemChange);
      window.removeEventListener("hakhe-theme-change", sync);
    };
  }, []);

  if (variant === "segmented") {
    const options: { key: ThemePreference; label: string }[] = [
      { key: "light", label: "Sáng" },
      { key: "dark", label: "Tối" },
      { key: "auto", label: "Tự động" },
    ];
    return (
      <div className="theme-segmented" role="group" aria-label="Chế độ giao diện Sáng, Tối hoặc Tự động">
        {options.map((opt) => (
          <button
            key={opt.key}
            type="button"
            className={mounted && pref === opt.key ? "is-active" : undefined}
            aria-pressed={mounted && pref === opt.key}
            onClick={() => {
              setPref(opt.key);
              applyThemePreference(opt.key);
            }}
          >
            {opt.label}
          </button>
        ))}
      </div>
    );
  }

  function cycleMode() {
    const order: ThemePreference[] = ["light", "dark", "auto"];
    const next = order[(order.indexOf(pref) + 1) % order.length];
    setPref(next);
    applyThemePreference(next);
  }

  const label = !mounted
    ? "Giao diện"
    : pref === "dark"
      ? "Tối"
      : pref === "light"
        ? "Sáng"
        : "Tự động";
  const icon = !mounted ? "◐" : pref === "dark" ? "☾" : pref === "light" ? "☀" : "◐";

  return (
    <button
      type="button"
      onClick={cycleMode}
      className="btn secondary theme-btn"
      aria-label={`Chế độ giao diện hiện tại: ${label}. Nhấn để đổi Sáng / Tối / Tự động`}
      title={`Giao diện: ${label} (Nhấn để chuyển Sáng → Tối → Tự động)`}
    >
      <span aria-hidden="true">{icon}</span>
      <span className="theme-btn-text">{label}</span>
    </button>
  );
}
