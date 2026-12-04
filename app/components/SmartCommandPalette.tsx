"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { APP_CARDS } from "@/app/lib/app-catalog";

type CommandAction = {
  id: string;
  label: string;
  desc: string;
  group: "Điều hướng" | "Hành động nhanh" | "Giao diện thông minh";
  keywords: string;
  run: () => void;
};

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((ev: { results?: ArrayLike<ArrayLike<{ transcript?: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
};

function normalizeVi(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .trim();
}

function setTheme(pref: "light" | "dark" | "auto") {
  const resolved =
    pref === "auto"
      ? window.matchMedia?.("(prefers-color-scheme: dark)")?.matches
        ? "dark"
        : "light"
      : pref;
  document.documentElement.dataset.themeMode = pref;
  document.documentElement.dataset.theme = resolved;
  try {
    localStorage.setItem("hakhe-theme", pref);
  } catch {}
  window.dispatchEvent(new Event("hakhe-theme-change"));
}

function toggleEcoMode() {
  const next = document.documentElement.dataset.eco === "on" ? "off" : "on";
  document.documentElement.dataset.eco = next;
  try {
    localStorage.setItem("hakhe-eco", next);
  } catch {}
  window.dispatchEvent(new Event("hakhe-smart-ui-change"));
}

function toggleLargeText() {
  const next = document.documentElement.dataset.textScale === "lg" ? "md" : "lg";
  document.documentElement.dataset.textScale = next;
  try {
    localStorage.setItem("hakhe-text-scale", next);
  } catch {}
  window.dispatchEvent(new Event("hakhe-smart-ui-change"));
}

export function SmartCommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);
  const [listening, setListening] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const recRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    setVoiceSupported(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
  }, []);

  const closePalette = useCallback(() => {
    setOpen(false);
    setQuery("");
    setActiveIdx(0);
    if (recRef.current) {
      try {
        recRef.current.stop();
      } catch {}
      setListening(false);
    }
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === "Escape" && open) {
        e.preventDefault();
        closePalette();
      }
    };
    const onCustomOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("hakhe-open-command", onCustomOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("hakhe-open-command", onCustomOpen);
    };
  }, [open, closePalette]);

  useEffect(() => {
    if (open) {
      const t = window.setTimeout(() => inputRef.current?.focus(), 20);
      return () => window.clearTimeout(t);
    }
  }, [open]);

  const commands: CommandAction[] = useMemo(() => {
    const navItems: CommandAction[] = APP_CARDS.map((card) => ({
      id: `nav-${card.key}`,
      label: card.title,
      desc: card.subtitle,
      group: "Điều hướng",
      keywords: normalizeVi(`${card.title} ${card.subtitle} ${card.key}`),
      run: () => {
        closePalette();
        router.push(card.href);
      },
    }));

    const quickItems: CommandAction[] = [
      {
        id: "act-home",
        label: "Về Trung tâm điều hành",
        desc: "Mở trang tổng quan HÀ KHÊ AI 8.0",
        group: "Hành động nhanh",
        keywords: "trang chu tong quan home dashboard",
        run: () => {
          closePalette();
          router.push("/dashboard");
        },
      },
      {
        id: "act-export-households",
        label: "Mở phân hệ Hộ gia đình & Nhập Excel",
        desc: "Quản lý chủ hộ, nhân khẩu liên kết và mẫu Excel chuẩn",
        group: "Hành động nhanh",
        keywords: "excel nhap xuat ho gia dinh nhan khau",
        run: () => {
          closePalette();
          router.push("/dashboard/households");
        },
      },
      {
        id: "ui-theme-light",
        label: "Chuyển giao diện Sáng",
        desc: "Tối ưu hiển thị ban ngày, tương phản cao",
        group: "Giao diện thông minh",
        keywords: "sang light giao dien theme",
        run: () => {
          setTheme("light");
          closePalette();
        },
      },
      {
        id: "ui-theme-dark",
        label: "Chuyển giao diện Tối (Liquid Glass)",
        desc: "Nền tối sâu giảm mỏi mắt ban đêm",
        group: "Giao diện thông minh",
        keywords: "toi dark giao dien dem theme",
        run: () => {
          setTheme("dark");
          closePalette();
        },
      },
      {
        id: "ui-theme-auto",
        label: "Giao diện Tự động theo thiết bị",
        desc: "Tự đồng bộ Sáng/Tối theo hệ điều hành iOS/Windows",
        group: "Giao diện thông minh",
        keywords: "tu dong auto theme he thong",
        run: () => {
          setTheme("auto");
          closePalette();
        },
      },
      {
        id: "ui-text-scale",
        label: "Bật / Tắt cỡ chữ lớn dễ đọc",
        desc: "Phóng to chữ thông minh cho điện thoại và bảng biểu",
        group: "Giao diện thông minh",
        keywords: "co chu lon font to de doc",
        run: () => {
          toggleLargeText();
          closePalette();
        },
      },
      {
        id: "ui-eco",
        label: "Bật / Tắt chế độ Smart Eco (Tiết kiệm pin)",
        desc: "Giảm hiệu ứng mờ và chuyển động để tối ưu pin & hiệu suất",
        group: "Giao diện thông minh",
        keywords: "eco tiet kiem pin giam hieu ung nhanh",
        run: () => {
          toggleEcoMode();
          closePalette();
        },
      },
    ];

    return [...quickItems, ...navItems];
  }, [closePalette, router]);

  const filtered = useMemo(() => {
    const q = normalizeVi(query);
    if (!q) return commands.slice(0, 10);
    const hits = commands.filter((c) => c.keywords.includes(q) || normalizeVi(c.label).includes(q));
    if (query.trim().length >= 2) {
      hits.push({
        id: "search-resident",
        label: `Tra cứu “${query.trim()}” trong toàn bộ dữ liệu thôn`,
        desc: "Tìm theo tên nhân khẩu, chủ hộ, ngày sinh hoặc quan hệ gia đình",
        group: "Hành động nhanh",
        keywords: q,
        run: () => {
          const dest = `/dashboard?q=${encodeURIComponent(query.trim())}`;
          closePalette();
          router.push(dest);
        },
      });
    }
    return hits.slice(0, 10);
  }, [commands, query, closePalette, router]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  function startVoice() {
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) return;
    if (listening && recRef.current) {
      recRef.current.stop();
      setListening(false);
      return;
    }
    const rec = new Ctor();
    rec.lang = "vi-VN";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (ev) => {
      const text = ev.results?.[0]?.[0]?.transcript?.trim();
      if (text) setQuery(text);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recRef.current = rec;
    setListening(true);
    try {
      rec.start();
    } catch {
      setListening(false);
    }
  }

  return (
    <>
      <button
        type="button"
        className="cmd-trigger-btn"
        onClick={() => setOpen(true)}
        aria-label="Mở bảng ra lệnh thông minh (Ctrl+K hoặc ⌘K)"
        title="Ra lệnh nhanh (Ctrl+K)"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" strokeLinecap="round" />
        </svg>
        <span className="cmd-trigger-text">Ra lệnh nhanh…</span>
        <kbd className="cmd-kbd">⌘K</kbd>
      </button>

      {open && (
        <div
          className="cmd-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Trung tâm ra lệnh thông minh Hà Khê AI"
          onClick={(e) => {
            if (e.target === e.currentTarget) closePalette();
          }}
        >
          <div className="cmd-modal glass-panel">
            <div className="cmd-input-row">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" strokeLinecap="round" />
              </svg>
              <input
                ref={inputRef}
                type="search"
                autoComplete="off"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setActiveIdx((i) => Math.min(filtered.length - 1, i + 1));
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setActiveIdx((i) => Math.max(0, i - 1));
                  } else if (e.key === "Enter" && filtered[activeIdx]) {
                    e.preventDefault();
                    filtered[activeIdx].run();
                  }
                }}
                placeholder="Gõ lệnh: mở quân sự, chế độ tối, cỡ chữ lớn, hoặc tra cứu tên…"
                aria-label="Nhập lệnh hoặc từ khóa tra cứu"
              />
              {voiceSupported && (
                <button
                  type="button"
                  className={`cmd-voice-btn ${listening ? "is-listening" : ""}`}
                  onClick={startVoice}
                  aria-label={listening ? "Dừng nhận giọng nói" : "Ra lệnh bằng giọng nói tiếng Việt"}
                  title="Ra lệnh bằng giọng nói (vi-VN)"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <rect x="9" y="3" width="6" height="12" rx="3" />
                    <path d="M5 11a7 7 0 0 0 14 0M12 18v3" strokeLinecap="round" />
                  </svg>
                </button>
              )}
              <button
                type="button"
                className="cmd-close-btn"
                onClick={closePalette}
                aria-label="Đóng bảng lệnh"
              >
                Esc
              </button>
            </div>

            <ul className="cmd-list" role="listbox" aria-label="Danh sách lệnh gợi ý">
              {filtered.map((item, idx) => (
                <li key={item.id} role="option" aria-selected={idx === activeIdx}>
                  <button
                    type="button"
                    className={`cmd-item ${idx === activeIdx ? "is-active" : ""}`}
                    onMouseEnter={() => setActiveIdx(idx)}
                    onClick={item.run}
                  >
                    <div className="cmd-item-main">
                      <strong>{item.label}</strong>
                      <span>{item.desc}</span>
                    </div>
                    <span className="cmd-item-tag">{item.group}</span>
                  </button>
                </li>
              ))}
            </ul>

            <div className="cmd-footer">
              <span>↑↓ chọn · Enter mở · Esc đóng</span>
              <span>Xử lý nội bộ · Không gửi PII ra ngoài</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
