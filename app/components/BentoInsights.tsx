import Link from "next/link";

type BentoCounts = {
  households: number;
  residents: number;
  military: number;
  youth: number;
  land: number;
  documents: number;
};

export function BentoInsights({ counts }: { counts: BentoCounts }) {
  const bars = [
    { label: "Hộ dân", value: counts.households, color: "#0ea5e9" },
    { label: "Nhân khẩu", value: counts.residents, color: "#10b981" },
    { label: "Quân sự", value: counts.military, color: "#14b8a6" },
    { label: "Đoàn", value: counts.youth, color: "#6366f1" },
    { label: "Đất đai", value: counts.land, color: "#f59e0b" },
    { label: "Văn bản", value: counts.documents, color: "#8b5cf6" },
  ];
  const maxVal = Math.max(1, ...bars.map((b) => b.value));

  return (
    <section className="bento-grid" aria-label="Bảng điều hành tổng hợp">
      <article className="bento-card bento-stats-card glass-panel">
        <div className="widget-head">
          <span className="widget-eyebrow">BẢNG ĐIỀU HÀNH DỮ LIỆU</span>
          <span className="widget-chip">Trực tiếp</span>
        </div>
        <div className="bento-kpis">
          <div>
            <small>Hộ gia đình</small>
            <strong>{counts.households}</strong>
          </div>
          <div>
            <small>Nhân khẩu liên kết</small>
            <strong>{counts.residents}</strong>
          </div>
          <div>
            <small>Hồ sơ chuyên đề</small>
            <strong>{counts.military + counts.youth + counts.land + counts.documents}</strong>
          </div>
        </div>
        <div className="bento-bars" aria-hidden="true">
          {bars.map((b) => {
            const pct = Math.max(12, Math.round((b.value / maxVal) * 100));
            return (
              <div key={b.label} className="bento-bar-col">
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
      </article>

      <article className="bento-card glass-panel bento-quick-card">
        <div className="widget-head">
          <span className="widget-eyebrow">TRỢ LÝ &amp; QUY TRÌNH</span>
          <span className="widget-chip">An toàn PII</span>
        </div>
        <h3 className="bento-title">Điều hành thông minh 3.1</h3>
        <p className="muted" style={{ margin: "4px 0 12px" }}>
          Mở từng phân hệ ở chế độ toàn màn hình, hỗ trợ nhập/xuất Excel chuẩn, xuất Word và sao lưu SHA-256.
        </p>
        <div className="toolbar-row">
          <Link href="/dashboard/assistant" className="btn">
            Mở Trợ lý AI
          </Link>
          <Link href="/dashboard/settings#backup" className="btn secondary">
            Sao lưu JSON
          </Link>
        </div>
      </article>
    </section>
  );
}
