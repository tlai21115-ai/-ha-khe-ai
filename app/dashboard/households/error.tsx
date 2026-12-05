"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function HouseholdsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("HÀ KHÊ AI households error", error?.digest ?? "HOUSEHOLDS_ERR");
  }, [error]);

  return (
    <section className="card section" role="alert" style={{ maxWidth: 680, margin: "24px auto" }}>
      <div className="sectionhead">
        <h2>Không thể mở phân hệ Hộ gia đình</h2>
        <span className="pill">An toàn dữ liệu</span>
      </div>
      <p className="muted" style={{ marginTop: 8 }}>
        Phân hệ Hộ gia đình gặp sự cố tạm thời khi tải trên trình duyệt. Không có dữ liệu nào bị xóa hay thay đổi.
      </p>
      {error?.digest && (
        <p className="muted" style={{ fontSize: 12 }}>
          Mã chẩn đoán: {error.digest}
        </p>
      )}
      <div className="toolbar-row" style={{ marginTop: 14 }}>
        <button type="button" className="btn" onClick={() => reset()}>
          Tải lại Hộ gia đình
        </button>
        <Link className="btn secondary" href="/dashboard">
          Về Trung tâm điều hành
        </Link>
      </div>
    </section>
  );
}
