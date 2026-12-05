"use client";

import { useActionState } from "react";
import Link from "next/link";
import { ThemeToggle } from "@/app/components/ThemeToggle";
import {
  requestPasswordResetAction,
  type ForgotPasswordState,
} from "@/app/forgot-password/actions";

export default function ForgotPasswordPage() {
  const [state, formAction, pending] = useActionState<ForgotPasswordState | null, FormData>(
    requestPasswordResetAction,
    null
  );

  return (
    <main className="login">
      <div className="loginbox card">
        <div className="sectionhead" style={{ marginBottom: 8 }}>
          <span className="pill">KHÔI PHỤC TÀI KHOẢN</span>
          <ThemeToggle />
        </div>
        <h1 className="heading" style={{ marginBottom: 4 }}>
          Quên mật khẩu
        </h1>
        <p className="muted" style={{ marginTop: 0, marginBottom: 18 }}>
          Nhập email quản trị hoặc tài khoản đã đăng ký để nhận liên kết xác minh đặt lại mật khẩu (hiệu lực 15 phút).
        </p>

        {state && (
          <div
            role="status"
            className={state.ok ? "status-box ok" : "status-box err"}
            style={{ marginBottom: 14 }}
          >
            {state.message}
          </div>
        )}

        <form action={formAction} style={{ display: "grid", gap: 14 }}>
          <label className="field">
            Email tài khoản
            <input
              name="email"
              type="email"
              autoComplete="email"
              required
              maxLength={254}
              placeholder="nhap-email@domain.com"
            />
          </label>
          <button className="btn" type="submit" disabled={pending} style={{ minHeight: 44 }}>
            {pending ? "Đang gửi liên kết xác minh..." : "Gửi liên kết xác minh"}
          </button>
        </form>

        <div style={{ marginTop: 16, textAlign: "center" }}>
          <Link href="/login" className="forgot-link">
            ← Quay lại trang đăng nhập
          </Link>
        </div>
      </div>
    </main>
  );
}
