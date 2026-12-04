"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("HÀ KHÊ AI dashboard error", error?.digest ?? "CLIENT_ERR");
  }, [error]);

  return (
    <section className="card section" role="alert" style={{ maxWidth: 680, margin: "24px auto" }}>
      <div className="sectionhead">
        <h2>Không thể mở trang lúc này</h2>
        <span className="pill">Khôi phục an toàn</span>
      </div>
      <p className="muted" style={{ marginTop: 8 }}>
        Đã xảy ra sự cố tạm thời khi hiển thị phân hệ. Dữ liệu của bạn vẫn được bảo toàn an toàn.
        Hãy thử tải lại trang hoặc quay về Trung tâm điều hành.
      </p>
      {error?.digest && (
        <p className="muted" style={{ fontSize: 12 }}>
          Mã chẩn đoán: {error.digest}
        </p>
      )}
      <div className="toolbar-row" style={{ marginTop: 14 }}>
        <button type="button" className="btn" onClick={() => reset()}>
          Thử tải lại
        </button>
        <Link className="btn secondary" href="/dashboard">
          Về Trung tâm điều hành
        </Link>
      </div>
    </section>
  );
}
