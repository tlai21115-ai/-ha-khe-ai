"use client";

import { useActionState, useEffect, useRef } from "react";
import {
  changeOwnPasswordAction,
  type UserActionResult,
} from "@/app/dashboard/settings/actions";

export function ChangePasswordForm() {
  const [state, formAction, pending] = useActionState<UserActionResult | null, FormData>(
    changeOwnPasswordAction,
    null
  );
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok) {
      formRef.current?.reset();
    }
  }, [state]);

  return (
    <div>
      <form ref={formRef} action={formAction} className="recordform">
        <label className="field">
          Mật khẩu hiện tại
          <input
            name="currentPassword"
            type="password"
            autoComplete="current-password"
            required
            maxLength={128}
          />
        </label>
        <label className="field">
          Mật khẩu mới (tối thiểu 12 ký tự)
          <input
            name="newPassword"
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
        <button className="btn" type="submit" disabled={pending}>
          {pending ? "Đang cập nhật..." : "Đổi mật khẩu"}
        </button>
      </form>
      {state && (
        <div
          role="status"
          className={state.ok ? "status-box ok" : "status-box err"}
          style={{ marginTop: 12 }}
        >
          {state.message}
        </div>
      )}
    </div>
  );
}
