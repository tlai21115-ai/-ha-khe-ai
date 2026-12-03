"use client";

import { useActionState, useState } from "react";
import { importExcelAction, type ExcelImportResult } from "@/actions";

export function ExcelImportPanel({ moduleKey }: { moduleKey: string }) {
  const boundAction = importExcelAction.bind(null, moduleKey);
  const [state, formAction, pending] = useActionState<ExcelImportResult | null, FormData>(
    boundAction,
    null
  );
  const [confirmed, setConfirmed] = useState(false);

  return (
    <details className="excel-import-box">
      <summary>Nhập dữ liệu hàng loạt từ Excel (.xlsx)</summary>
      <div className="excel-import-inner">
        <div className="toolbar-row" style={{ marginBottom: 10 }}>
          <a
            className="btn secondary"
            href={`/dashboard/${moduleKey}/export?format=xlsx&template=1`}
          >
            Tải tệp Mẫu Excel (.xlsx)
          </a>
          <span className="pill">Tối đa 500 dòng / lượt · Kiểm tra trước khi lưu</span>
        </div>

        <form action={formAction} className="backup-form">
          <label className="field">
            Chọn tệp Excel (.xlsx)
            <input
              name="excelFile"
              type="file"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              required
            />
          </label>

          <label className="check-row">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
            />
            <span>Xác nhận dữ liệu đã kiểm tra và cho phép thêm vào hệ thống</span>
          </label>

          <div className="toolbar-row">
            <button type="submit" name="mode" value="preview" className="btn secondary" disabled={pending}>
              {pending ? "Đang kiểm tra..." : "Kiểm tra tệp Excel"}
            </button>
            <button type="submit" name="mode" value="import" className="btn" disabled={pending || !confirmed}>
              {pending ? "Đang nhập..." : "Nhập vào hệ thống"}
            </button>
          </div>
        </form>

        {state && (
          <div
            role="status"
            className={state.ok ? "status-box ok" : "status-box err"}
            style={{ marginTop: 12 }}
          >
            <strong>{state.message}</strong>
            {state.errors && state.errors.length > 0 && (
              <ul style={{ margin: "8px 0 0", paddingLeft: 18 }}>
                {state.errors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </details>
  );
}
