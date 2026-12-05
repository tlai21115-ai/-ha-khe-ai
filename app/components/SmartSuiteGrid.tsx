"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type SuiteItem = {
  no: string;
  title: string;
  desc: string;
  href?: string;
  action?: "command" | "eco";
};

const SMART_SUITE_ITEMS: SuiteItem[] = [
  { no: "01", title: "Smart Design System", desc: "Chuẩn hóa giao diện Sáng / Tối / Tự động & cỡ chữ", href: "/dashboard/settings#security" },
  { no: "02", title: "Smart OS", desc: "Nền tảng điều phối 3 nhóm ứng dụng đa thiết bị", href: "#operations" },
  { no: "03", title: "Smart AI Agent", desc: "Trợ lý AI nội bộ ẩn danh · 0 chi phí phát sinh", href: "/dashboard/assistant" },
  { no: "04", title: "Smart Command Center", desc: "Điều khiển nhanh bằng phím tắt ⌘K & giọng nói", action: "command" },
  { no: "05", title: "Smart Data 360°", desc: "Liên thông Hộ gia đình – Nhân khẩu – Quân sự", href: "/dashboard/households" },
  { no: "06", title: "Smart Dashboard", desc: "Bảng điều hành KPI, biểu đồ cột & biểu đồ tròn", href: "#smart-dashboard" },
  { no: "07", title: "Smart Workflow", desc: "Quy trình 5 bước: Tạo việc → Hoàn thành", href: "#smart-dashboard" },
  { no: "08", title: "Smart Notification", desc: "Nhắc lịch vạn niên, bảo mật & sao lưu theo quyền", href: "#live-widgets" },
  { no: "09", title: "Smart Document Studio", desc: "Nhập Excel, Word .docx, PDF, ZIP, OCR & xuất file", href: "/dashboard/documents" },
  { no: "10", title: "Smart Eco", desc: "Tối ưu hiệu suất 60fps & tiết kiệm pin di động", action: "eco" },
  { no: "11", title: "Smart Security & Privacy", desc: "Phân quyền RBAC, HttpOnly JWT, Nhật ký thao tác", href: "/dashboard/settings#security" },
  { no: "12", title: "Smart Update Center", desc: "Phiên bản 8.0.0 OFFICIAL · Sao lưu SHA-256 & phục hồi", href: "/dashboard/settings#backup" },
];

export function SmartSuiteGrid() {
  const [ecoOn, setEcoOn] = useState(false);

  useEffect(() => {
    const sync = () => setEcoOn(document.documentElement.dataset.eco === "on");
    sync();
    window.addEventListener("hakhe-smart-ui-change", sync);
    return () => window.removeEventListener("hakhe-smart-ui-change", sync);
  }, []);

  function runAction(action: "command" | "eco") {
    if (action === "command") {
      window.dispatchEvent(new Event("hakhe-open-command"));
      return;
    }
    const next = document.documentElement.dataset.eco === "on" ? "off" : "on";
    document.documentElement.dataset.eco = next;
    try {
      localStorage.setItem("hakhe-eco", next);
    } catch {}
    window.dispatchEvent(new Event("hakhe-smart-ui-change"));
  }

  return (
    <details className="card section smart-suite-box">
      <summary className="smart-suite-summary">
        <div>
          <strong>12 Chuyên đề Chiến lược · Smart Suite 8.0</strong>
          <span className="muted">Nhấn để mở nhanh toàn bộ 12 năng lực hệ sinh thái HÀ KHÊ AI 8.0</span>
        </div>
        <span className="pill" translate="no">8.0.0 OFFICIAL</span>
      </summary>
      <div className="smart-suite-grid">
        {SMART_SUITE_ITEMS.map((item) => {
          const inner = (
            <>
              <div className="suite-tile-head">
                <span className="suite-tile-no num-tabular">{item.no}</span>
                {item.action === "eco" && (
                  <span className="widget-chip">{ecoOn ? "Đang bật Eco" : "Đầy đủ 3D"}</span>
                )}
              </div>
              <strong>{item.title}</strong>
              <p>{item.desc}</p>
            </>
          );

          if (item.action) {
            return (
              <button
                key={item.no}
                type="button"
                className="smart-suite-tile"
                onClick={() => runAction(item.action!)}
              >
                {inner}
              </button>
            );
          }

          if (item.href?.startsWith("#")) {
            return (
              <a key={item.no} href={item.href} className="smart-suite-tile">
                {inner}
              </a>
            );
          }

          return (
            <Link key={item.no} href={item.href ?? "/dashboard"} className="smart-suite-tile">
              {inner}
            </Link>
          );
        })}
      </div>
    </details>
  );
}
