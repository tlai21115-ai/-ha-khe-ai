"use client";

import { useState } from "react";
import Link from "next/link";

type BentoCounts = {
  households: number;
  residents: number;
  military: number;
  youth: number;
  land: number;
  documents: number;
};

const WORKFLOW_STEPS = [
  {
    id: "create",
    label: "Tạo việc",
    title: "Bước 1 · Tiếp nhận & nhập liệu",
    desc: "Tạo mới hồ sơ dân cư, quân sự, đất đai hoặc nhập hàng loạt từ file Excel chuẩn mẫu.",
    href: "/dashboard/households",
    cta: "Mở Hộ gia đình",
  },
  {
    id: "assign",
    label: "Phân công",
    title: "Bước 2 · Phân quyền xử lý",
    desc: "Phân công cán bộ theo vai trò ADMIN / EDITOR / VIEWER, đảm bảo đúng thẩm quyền.",
    href: "/dashboard/settings#security",
    cta: "Quản lý phân quyền",
  },
  {
    id: "execute",
    label: "Thực hiện",
    title: "Bước 3 · Soạn thảo & cập nhật",
    desc: "Cập nhật biến động theo chuyên đề hoặc dùng Trợ lý AI soạn thảo công văn nhanh.",
    href: "/dashboard/assistant",
    cta: "Mở Trợ lý AI",
  },
  {
    id: "review",
    label: "Kiểm tra",
    title: "Bước 4 · Đối chiếu & nhật ký",
    desc: "Tra cứu chéo gia phả, đối chiếu số liệu và rà soát Nhật ký thao tác theo thời gian thực.",
    href: "/dashboard/settings#audit",
    cta: "Xem nhật ký",
  },
  {
    id: "done",
    label: "Hoàn thành",
    title: "Bước 5 · Xuất báo cáo & sao lưu",
    desc: "Xuất báo cáo Word / Excel định dạng chuẩn và tạo bản sao lưu JSON có mã kiểm tra SHA-256.",
    href: "/dashboard/settings#backup",
    cta: "Sao lưu SHA-256",
  },
] as const;

export function BentoInsights({ counts }: { counts: BentoCounts }) {
  const [activeStepIdx, setActiveStepIdx] = useState(0);

  const bars = [
    { label: "Hộ dân", value: counts.households, color: "#0ea5e9" },
    { label: "Nhân khẩu", value: counts.residents, color: "#10b981" },
    { label: "Quân sự", value: counts.military, color: "#14b8a6" },
    { label: "Đoàn", value: counts.youth, color: "#6366f1" },
    { label: "Đất đai", value: counts.land, color: "#f59e0b" },
    { label: "Văn bản", value: counts.documents, color: "#8b5cf6" },
  ];
  const maxVal = Math.max(1, ...bars.map((b) => b.value));

  // Donut breakdown of operational modules (safe aggregate counts only)
  const segments = [
    { label: "Dân cư", value: counts.households + counts.residents, color: "#0ea5e9" },
    { label: "Quân sự & Đoàn", value: counts.military + counts.youth, color: "#10b981" },
    { label: "Đất đai", value: counts.land, color: "#f59e0b" },
    { label: "Văn bản", value: counts.documents, color: "#8b5cf6" },
  ];
  const donutTotal = Math.max(
    1,
    segments.reduce((acc, s) => acc + s.value, 0)
  );
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  let offsetAcc = 0;

  const currentStep = WORKFLOW_STEPS[activeStepIdx];

  return (
    <section id="smart-dashboard" className="bento-grid" aria-label="Bảng điều hành tổng hợp và quy trình công việc">
      <article className="bento-card bento-stats-card glass-panel">
        <div className="widget-head">
          <span className="widget-eyebrow">BẢNG ĐIỀU HÀNH (SMART DASHBOARD)</span>
          <span className="widget-chip">Dữ liệu trực tiếp</span>
        </div>

        <div className="bento-kpis">
          <div>
            <small>Hộ gia đình</small>
            <strong className="num-tabular">{counts.households.toLocaleString("vi-VN")}</strong>
          </div>
          <div>
            <small>Nhân khẩu liên kết</small>
            <strong className="num-tabular">{counts.residents.toLocaleString("vi-VN")}</strong>
          </div>
          <div>
            <small>Hồ sơ chuyên đề</small>
            <strong className="num-tabular">
              {(counts.military + counts.youth + counts.land + counts.documents).toLocaleString("vi-VN")}
            </strong>
          </div>
        </div>

        <div className="bento-charts-split">
          <div className="bento-bars" role="img" aria-label="Biểu đồ cột số lượng hồ sơ theo 6 nhóm dữ liệu">
            {bars.map((b) => {
              const pct = Math.max(14, Math.round((b.value / maxVal) * 100));
              return (
                <div key={b.label} className="bento-bar-col" title={`${b.label}: ${b.value}`}>
                  <small className="bento-bar-val num-tabular">{b.value}</small>
                  <div className="bento-bar-track">
                    <div
                      className="bento-bar-fill"
                      style={{ height: `${pct}%`, background: b.color }}
                    />
                  </div>
                  <span>{b.label}</span>
                </div>
              );
            })}
          </div>

          <div className="bento-donut-wrap">
            <svg
              viewBox="0 0 96 96"
              width={96}
              height={96}
              className="bento-donut-svg"
              role="img"
              aria-label="Biểu đồ tỷ trọng dữ liệu theo lĩnh vực"
            >
              <circle cx="48" cy="48" r={radius} fill="none" stroke="var(--line)" strokeWidth="11" />
              {segments.map((seg) => {
                const segLen = (seg.value / donutTotal) * circumference;
                const dashArray = `${segLen} ${circumference - segLen}`;
                const dashOffset = -offsetAcc;
                offsetAcc += segLen;
                if (seg.value <= 0) return null;
                return (
                  <circle
                    key={seg.label}
                    cx="48"
                    cy="48"
                    r={radius}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth="11"
                    strokeDasharray={dashArray}
                    strokeDashoffset={dashOffset}
                    transform="rotate(-90 48 48)"
                  />
                );
              })}
              <text x="48" y="46" textAnchor="middle" className="donut-center-num">
                {donutTotal}
              </text>
              <text x="48" y="59" textAnchor="middle" className="donut-center-sub">
                bản ghi
              </text>
            </svg>
            <ul className="bento-donut-legend">
              {segments.map((seg) => (
                <li key={seg.label}>
                  <span className="legend-dot" style={{ background: seg.color }} aria-hidden="true" />
                  <span>{seg.label}</span>
                  <strong className="num-tabular">{seg.value}</strong>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </article>

      <article className="bento-card glass-panel bento-quick-card">
        <div className="widget-head">
          <span className="widget-eyebrow">QUY TRÌNH CÔNG VIỆC (SMART WORKFLOW)</span>
          <span className="widget-chip">An toàn PII</span>
        </div>

        <ol className="workflow-stepper" aria-label="Quy trình xử lý công việc 5 bước">
          {WORKFLOW_STEPS.map((step, idx) => {
            const active = idx === activeStepIdx;
            return (
              <li key={step.id}>
                <button
                  type="button"
                  className={`wf-step-btn ${active ? "is-active" : ""}`}
                  onClick={() => setActiveStepIdx(idx)}
                  aria-current={active ? "step" : undefined}
                >
                  <span className="wf-step-num">{idx + 1}</span>
                  <span className="wf-step-label">{step.label}</span>
                </button>
              </li>
            );
          })}
        </ol>

        <div className="wf-detail-box" aria-live="polite">
          <h3 className="bento-title">{currentStep.title}</h3>
          <p className="muted" style={{ margin: "4px 0 12px" }}>
            {currentStep.desc}
          </p>
          <div className="toolbar-row">
            <Link href={currentStep.href} className="btn">
              {currentStep.cta}
            </Link>
            <Link href="/dashboard/documents" className="btn secondary">
              Văn bản &amp; Excel
            </Link>
          </div>
        </div>
      </article>
    </section>
  );
}
