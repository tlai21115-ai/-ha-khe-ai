"use client";

import { useActionState, useState } from "react";
import {
  importHouseholdMembersAction,
  type ExcelImportResult,
} from "@/actions";

export function HouseholdMemberImportPanel({ householdId }: { householdId: string }) {
  const boundAction = importHouseholdMembersAction.bind(null, householdId);
  const [state, formAction, pending] = useActionState<ExcelImportResult | null, FormData>(
    boundAction,
    null
  );
  const [confirmed, setConfirmed] = useState(false);

  return (
    <details className="excel-import-box">
      <summary>Nhập thành viên từ nhiều loại tệp</summary>
      <div className="excel-import-inner">
        <p className="muted">
          Tệp được kiểm tra và lưu vào hộ đang mở. Hỗ trợ XLSX, CSV, TSV, TXT, JSON, XML và Word (.docx);
          tối đa 5 tệp, 500 dòng và tổng 4 MB mỗi lượt (tối đa 4 MB mỗi tệp). Tệp .xls cần lưu lại thành .xlsx; tệp .doc cần lưu lại thành .docx.
        </p>
        <form action={formAction} className="backup-form">
          <label className="field">
            Chọn tệp thành viên (có thể chọn nhiều)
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
              onChange={(event) => setConfirmed(event.target.checked)}
            />
            <span>Xác nhận đã kiểm tra đúng hộ và thông tin thành viên</span>
          </label>
          <div className="toolbar-row">
            <button
              type="submit"
              name="mode"
              value="preview"
              className="btn secondary"
              disabled={pending}
            >
              {pending ? "Đang kiểm tra..." : "Kiểm tra tệp"}
            </button>
            <button
              type="submit"
              name="mode"
              value="import"
              className="btn"
              disabled={pending || !confirmed}
            >
              {pending ? "Đang nhập..." : "Nhập vào hộ này"}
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
