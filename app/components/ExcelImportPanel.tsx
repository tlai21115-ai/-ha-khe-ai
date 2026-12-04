"use client";

import { useActionState, useCallback, useState } from "react";
import { importExcelAction, type ExcelImportResult } from "@/actions";

export function ExcelImportPanel({ moduleKey }: { moduleKey: string }) {
  const action = useCallback(
    (prev: ExcelImportResult | null, formData: FormData) =>
      importExcelAction(moduleKey, prev, formData),
    [moduleKey]
  );
  const [state, formAction, pending] = useActionState<ExcelImportResult | null, FormData>(
    action,
    null
  );
  const [confirmed, setConfirmed] = useState(false);

  return (
    <details className="excel-import-box">
      <summary>Nhập dữ liệu từ nhiều loại tệp (Excel, Word .docx, CSV, TSV, TXT, JSON, XML)</summary>
      <div className="excel-import-inner">
        <p className="muted">
          Hỗ trợ Excel (.xlsx), Word (.docx — đọc bảng có hàng đầu là tiêu đề cột tiếng Việt), CSV, TSV, TXT, JSON và XML.
          Chọn tối đa 5 tệp, 500 dòng, tổng 4 MB mỗi lượt. Tệp Excel .xls đời cũ cần lưu lại thành .xlsx; tệp Word .doc đời cũ cần lưu lại thành .docx.
        </p>
        <div className="toolbar-row" style={{ marginBottom: 10 }}>
          <a
            className="btn secondary"
            href={`/dashboard/${moduleKey}/export?format=xlsx&template=1`}
          >
            Tải tệp Mẫu Excel (.xlsx)
          </a>
          <span className="pill">Kiểm tra lỗi &amp; trùng trước khi lưu · Xử lý trên máy chủ nội bộ</span>
        </div>

        <form action={formAction} className="backup-form">
          <input type="hidden" name="confirmed" value={confirmed ? "1" : "0"} />
          <label className="field">
            Chọn tệp dữ liệu (có thể chọn nhiều)
            <input
              name="excelFile"
              type="file"
              accept=".xlsx,.xls,.docx,.doc,.csv,.tsv,.txt,.json,.xml"
              multiple
              required
              onChange={() => setConfirmed(false)}
            />
          </label>

          <label className="check-row">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
            />
            <span>Xác nhận dữ liệu đã kiểm tra và cho phép thêm bản ghi mới vào hệ thống</span>
          </label>

          <div className="toolbar-row">
            <button type="submit" name="mode" value="preview" className="btn secondary" disabled={pending}>
              {pending ? "Đang kiểm tra…" : "Kiểm tra tệp"}
            </button>
            <button type="submit" name="mode" value="import" className="btn" disabled={pending || !confirmed}>
              {pending ? "Đang nhập…" : "Nhập vào hệ thống"}
            </button>
          </div>
        </form>

        {state && (
          <div
            role="status"
            aria-live="polite"
            className={state.ok ? "status-box ok" : "status-box err"}
            style={{ marginTop: 12 }}
          >
            <strong>{state.message}</strong>
            {state.matchedHeaders && state.matchedHeaders.length > 0 && (
              <div style={{ marginTop: 6, fontSize: 12 }}>
                Cột đã nhận diện: {state.matchedHeaders.join(", ")}
              </div>
            )}
            {state.duplicateDetails && state.duplicateDetails.length > 0 && (
              <div style={{ marginTop: 8 }}>
                <div style={{ fontSize: 12, fontWeight: 700 }}>Bản ghi trùng sẽ được bỏ qua:</div>
                <ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>
                  {state.duplicateDetails.map((dup, i) => (
                    <li key={i}>{dup}</li>
                  ))}
                </ul>
              </div>
            )}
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
