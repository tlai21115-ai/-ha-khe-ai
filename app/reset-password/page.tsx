import Link from "next/link";
import { verifyPasswordResetToken } from "@/lib/auth";
import { ThemeToggle } from "@/app/components/ThemeToggle";
import { ResetPasswordForm } from "@/app/components/ResetPasswordForm";

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  const rawToken = typeof token === "string" ? token : "";
  const verified = rawToken ? await verifyPasswordResetToken(rawToken) : null;

  return (
    <main className="login">
      <div className="loginbox card">
        <div className="sectionhead" style={{ marginBottom: 8 }}>
          <span className="pill">ĐẶT LẠI MẬT KHẨU</span>
          <ThemeToggle />
        </div>
        <h1 className="heading" style={{ marginBottom: 6 }}>
          Tạo mật khẩu mới
        </h1>

        {verified ? (
          <ResetPasswordForm token={rawToken} email={verified.user.email} />
        ) : (
          <>
            <div role="alert" className="status-box err" style={{ marginBottom: 16 }}>
              Liên kết xác minh không hợp lệ, đã hết hạn (quá 15 phút) hoặc đã được sử dụng trước đó.
            </div>
            <Link href="/forgot-password" className="btn" style={{ width: "100%", minHeight: 44 }}>
              Yêu cầu gửi lại liên kết mới
            </Link>
          </>
        )}

        <div style={{ marginTop: 16, textAlign: "center" }}>
          <Link href="/login" className="forgot-link">
            ← Quay lại trang đăng nhập
          </Link>
        </div>
      </div>
    </main>
  );
}
