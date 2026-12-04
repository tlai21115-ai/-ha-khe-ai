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
      <summary>Nhập dữ liệu từ nhiều loại tệp</summary>
      <div className="excel-import-inner">
        <p className="muted">
          Hỗ trợ XLSX, CSV, TSV, TXT, JSON, XML và Word (.docx). Chọn tối đa 5 tệp, 500 dòng, tổng 4 MB mỗi lượt (tối đa 4 MB mỗi tệp).
          Tệp .xls đời cũ cần lưu lại thành .xlsx; tệp Word .doc đời cũ cần lưu lại thành .docx.
        </p>
        <div className="toolbar-row" style={{ marginBottom: 10 }}>
          <a
            className="btn secondary"
            href={`/dashboard/${moduleKey}/export?format=xlsx&template=1`}
          >
            Tải tệp Mẫu Excel (.xlsx)
          </a>
          <span className="pill">Kiểm tra trước khi lưu · Tệp được kiểm tra trên máy chủ hệ thống, không gửi cho dịch vụ AI</span>
        </div>

        <form action={formAction} className="backup-form">
          <label className="field">
            Chọn tệp dữ liệu (có thể chọn nhiều)
            <input
              name="excelFile"
              type="file"
              accept=".xlsx,.csv,.tsv,.txt,.json,.xml,.docx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/csv,text/plain,application/json,application/xml,text/xml"
              multiple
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
              {pending ? "Đang kiểm tra..." : "Kiểm tra tệp"}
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
