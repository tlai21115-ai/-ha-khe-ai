"use client";

import { useActionState, useEffect, useRef } from "react";
import { createUserAction, type UserActionResult } from "@/app/dashboard/settings/actions";

export function UserCreateForm() {
  const [state, formAction, pending] = useActionState<UserActionResult | null, FormData>(
    createUserAction,
    null
  );
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok) {
      formRef.current?.reset();
    }
  }, [state]);

  return (
    <div style={{ marginBottom: 18 }}>
      <form ref={formRef} action={formAction} className="recordform">
        <label className="field">
          Email tài khoản mới
          <input name="email" type="email" required maxLength={254} placeholder="canbo@hakhe.local" />
        </label>
        <label className="field">
          Tên hiển thị
          <input name="displayName" required maxLength={100} placeholder="Cán bộ nhập liệu" />
        </label>
        <label className="field">
          Vai trò
          <select name="role" defaultValue="VIEWER">
            <option value="VIEWER">VIEWER (Chỉ xem)</option>
            <option value="EDITOR">EDITOR (Nhập & sửa)</option>
            <option value="ADMIN">ADMIN (Quản trị)</option>
          </select>
        </label>
        <label className="field">
          Mật khẩu (tối thiểu 12 ký tự)
          <input name="password" type="password" required minLength={12} maxLength={128} />
        </label>
        <button className="btn" type="submit" disabled={pending}>
          {pending ? "Đang tạo..." : "Tạo tài khoản"}
        </button>
      </form>
      {state && (
        <div role="status" className={state.ok ? "status-box ok" : "status-box err"} style={{ marginTop: 10 }}>
          {state.message}
        </div>
      )}
    </div>
  );
}
