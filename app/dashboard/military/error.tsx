"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function MilitaryError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("HÀ KHÊ AI military error", error?.digest ?? "MILITARY_ERR");
  }, [error]);

  return (
    <section className="card section" role="alert" style={{ maxWidth: 680, margin: "24px auto" }}>
      <div className="sectionhead">
        <h2>Không thể mở phân hệ Quản lý quân sự</h2>
        <span className="pill">An toàn dữ liệu</span>
      </div>
      <p className="muted" style={{ marginTop: 8 }}>
        Đã xảy ra sự cố tạm thời khi tải Smart Military 8.0. Dữ liệu quân sự và hộ gia đình vẫn được bảo toàn nguyên vẹn.
      </p>
      {error?.digest && (
        <p className="muted" style={{ fontSize: 12 }}>
          Mã chẩn đoán: {error.digest}
        </p>
      )}
      <div className="toolbar-row" style={{ marginTop: 14 }}>
        <button type="button" className="btn" onClick={() => reset()}>
          Tải lại Quân sự
        </button>
        <Link className="btn secondary" href="/dashboard">
          Về Trung tâm điều hành
        </Link>
      </div>
    </section>
  );
}
