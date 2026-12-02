"use client";

import { useActionState } from "react";
import {
  confirmPasswordResetAction,
  type ResetPasswordState,
} from "@/app/reset-password/actions";

export function ResetPasswordForm({ token, email }: { token: string; email: string }) {
  const [state, formAction, pending] = useActionState<ResetPasswordState | null, FormData>(
    confirmPasswordResetAction,
    null
  );

  return (
    <>
      <p className="muted" style={{ marginTop: 0, marginBottom: 16 }}>
        Xác minh hợp lệ cho tài khoản <strong>{email}</strong>. Nhập mật khẩu mới tối thiểu 12 ký tự.
      </p>

      {state && !state.ok && (
        <div role="alert" className="status-box err" style={{ marginBottom: 14 }}>
          {state.message}
        </div>
      )}

      <form action={formAction} style={{ display: "grid", gap: 14 }}>
        <input type="hidden" name="token" value={token} />
        <label className="field">
          Mật khẩu mới (tối thiểu 12 ký tự)
          <input
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={12}
            maxLength={128}
          />
        </label>
        <label className="field">
          Nhập lại mật khẩu mới
          <input
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            required
            minLength={12}
            maxLength={128}
          />
        </label>
        <button className="btn" type="submit" disabled={pending} style={{ minHeight: 44 }}>
          {pending ? "Đang lưu mật khẩu mới..." : "Xác nhận đặt lại mật khẩu"}
        </button>
      </form>
    </>
  );
}
