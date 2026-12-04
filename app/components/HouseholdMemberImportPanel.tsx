"use client";

import { useActionState, useCallback, useState } from "react";
import {
  importHouseholdMembersAction,
  type ExcelImportResult,
} from "@/actions";

export function HouseholdMemberImportPanel({ householdId }: { householdId: string }) {
  const action = useCallback(
    (prev: ExcelImportResult | null, formData: FormData) =>
      importHouseholdMembersAction(householdId, prev, formData),
    [householdId]
  );
  const [state, formAction, pending] = useActionState<ExcelImportResult | null, FormData>(
    action,
    null
  );
  const [confirmed, setConfirmed] = useState(false);

  return (
    <details className="excel-import-box">
      <summary>Nhập thành viên từ nhiều loại tệp (Excel, Word .docx, CSV, TSV, TXT, JSON, XML)</summary>
      <div className="excel-import-inner">
        <p className="muted">
          Thành viên được kiểm tra lỗi, kiểm tra trùng lặp và gắn trực tiếp vào hộ đang mở. Hỗ trợ XLSX, Word (.docx — hàng đầu bảng là tiêu đề cột tiếng Việt), CSV, TSV, TXT, JSON và XML;
          tối đa 5 tệp, 500 dòng và tổng 4 MB mỗi lượt. Tệp .xls cũ cần lưu lại thành .xlsx; tệp Word .doc cũ cần lưu lại thành .docx.
        </p>
        <form action={formAction} className="backup-form">
          <input type="hidden" name="confirmed" value={confirmed ? "1" : "0"} />
          <label className="field">
            Chọn tệp thành viên (có thể chọn nhiều)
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
              onChange={(event) => setConfirmed(event.target.checked)}
            />
            <span>Xác nhận đã kiểm tra đúng hộ đang mở và thông tin thành viên</span>
          </label>
          <div className="toolbar-row">
            <button
              type="submit"
              name="mode"
              value="preview"
              className="btn secondary"
              disabled={pending}
            >
              {pending ? "Đang kiểm tra…" : "Kiểm tra tệp"}
            </button>
            <button
              type="submit"
              name="mode"
              value="import"
              className="btn"
              disabled={pending || !confirmed}
            >
              {pending ? "Đang nhập…" : "Nhập vào hộ này"}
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
                <div style={{ fontSize: 12, fontWeight: 700 }}>Thành viên trùng sẽ được bỏ qua:</div>
                <ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>
                  {state.duplicateDetails.map((dup, index) => (
                    <li key={index}>{dup}</li>
                  ))}
                </ul>
              </div>
            )}
            {state.errors && state.errors.length > 0 && (
              <ul style={{ margin: "8px 0 0", paddingLeft: 18 }}>
                {state.errors.map((error, index) => (
                  <li key={index}>{error}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </details>
  );
}
