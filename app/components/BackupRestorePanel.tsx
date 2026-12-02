"use client";

import { useActionState, useState } from "react";
import { processBackupAction, type RestoreResult } from "@/app/dashboard/settings/actions";

export function BackupRestorePanel() {
  const [state, formAction, pending] = useActionState<RestoreResult | null, FormData>(
    processBackupAction,
    null
  );
  const [confirmRestore, setConfirmRestore] = useState(false);

  return (
    <div className="backup-panel">
      <div className="toolbar-row" style={{ marginBottom: 14 }}>
        <a className="btn" href="/dashboard/settings/backup">
          Tải bản sao lưu JSON (SHA-256)
        </a>
        <span className="pill">Không bao gồm mật khẩu tài khoản</span>
      </div>

      <form action={formAction} className="backup-form">
        <label className="field">
          Chọn tệp sao lưu (.json) để kiểm tra hoặc phục hồi bổ sung
          <input name="backupFile" type="file" accept="application/json,.json" required />
        </label>

        <label className="check-row">
          <input
            type="checkbox"
            checked={confirmRestore}
            onChange={(e) => setConfirmRestore(e.target.checked)}
          />
          <span>
            Xác nhận phục hồi bổ sung an toàn (chỉ chèn các bản ghi chưa tồn tại theo ID, không ghi đè hoặc xóa dữ liệu hiện có)
          </span>
        </label>

        <div className="toolbar-row">
          <button type="submit" name="mode" value="verify" className="btn secondary" disabled={pending}>
            {pending ? "Đang xử lý..." : "Kiểm tra tệp sao lưu"}
          </button>
          <button
            type="submit"
            name="mode"
            value="restore"
            className="btn"
            disabled={pending || !confirmRestore}
          >
            Phục hồi an toàn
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
          {state.counts && (
            <div className="muted" style={{ marginTop: 6 }}>
              Hộ: {state.counts.households} · Nhân khẩu: {state.counts.residents} · Quân sự:{" "}
              {state.counts.militaryRecords} · Đoàn: {state.counts.youthMembers} · Đất đai:{" "}
              {state.counts.landRecords} · Văn bản: {state.counts.documentRecords}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
