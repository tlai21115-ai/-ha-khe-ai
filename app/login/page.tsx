import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser, login } from "@/lib/auth";
import { ThemeToggle } from "@/app/components/ThemeToggle";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; reset?: string; diag?: string }>;
}) {
  if (await currentUser()) redirect("/dashboard");
  const { error, reset, diag } = await searchParams;

  async function submit(data: FormData) {
    "use server";
    const email = String(data.get("email") ?? "").trim();
    const password = String(data.get("password") ?? "");
    if (!email || email.length > 254 || !password || password.length > 128) {
      redirect("/login?error=1");
    }
    let ok = false;
    let diagCode = "";
    try {
      ok = await login(email, password);
      if (!ok) {
        const cfgEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
        const cfgPw = process.env.ADMIN_PASSWORD ?? "";
        if (cfgEmail && email.toLowerCase() === cfgEmail && cfgPw.length > 0 && cfgPw.length < 12) {
          diagCode = "OWNER_PW_LEN";
        }
      }
    } catch (error) {
      // Keep connection strings, submitted credentials and Prisma messages out of logs.
      const code =
        error && typeof error === "object"
          ? "errorCode" in error
            ? error.errorCode
            : "code" in error
              ? error.code
              : undefined
          : undefined;
      const message = error instanceof Error ? error.message : "";
      let reason = "LOGIN_SERVICE";
      if (typeof code === "string" && /^P\d{4}$/.test(code)) reason = code;
      else if (/could not locate the Query Engine|cannot find module.*query_engine|unable to require.*query_engine/i.test(message))
        reason = "DB_ENGINE";
      else if (/Environment variable not found: DATABASE_URL/i.test(message)) reason = "DB_CONFIG";
      else if (/can't reach database server|connection timed out/i.test(message)) reason = "DB_CONNECT";
      else if (/URL must start with|invalid (database|connection) (URL|string)|Error parsing connection string/i.test(message))
        reason = "DB_URL_FORMAT";
      else if (/tenant or user not found|authentication failed|password authentication failed/i.test(message))
        reason = "DB_CREDENTIAL";
      else if (/TLS|SSL certificate/i.test(message)) reason = "DB_TLS";
      else if (/not authorized|permission denied/i.test(message)) reason = "DB_PERMISSION";
      else if (/query engine|libquery_engine|libssl\.so/i.test(message)) reason = "DB_ENGINE";
      else if (error instanceof Error && error.name === "PrismaClientInitializationError") reason = "DB_INIT";
      else if (message === "AUTH_SECRET phải có ít nhất 32 ký tự") reason = "SESSION_CONFIG";
      diagCode = reason;
      console.error("HÀ KHÊ AI login service", reason);
    }
    if (ok) redirect("/dashboard");
    redirect(diagCode ? `/login?error=1&diag=${encodeURIComponent(diagCode)}` : "/login?error=1");
  }

  return (
    <main className="login login-smart">
      <div className="loginbox card glass-panel">
        <div className="sectionhead" style={{ marginBottom: 10 }}>
          <span className="pill" translate="no">HÀ KHÊ AI 8.0 · SMART OS</span>
          <ThemeToggle />
        </div>
        <div className="login-brand-row">
          <img src="/hakhe-icon.svg" alt="" width={46} height={46} aria-hidden="true" className="login-emblem" />
          <div>
            <h1 className="heading" style={{ margin: 0 }} translate="no">
              HÀ KHÊ AI
            </h1>
            <p className="muted" style={{ margin: "2px 0 0", fontSize: 13 }}>
              Hệ sinh thái quản lý thôn thông minh · Hà Khê – Bắc Đồng Quan
            </p>
          </div>
        </div>

        {reset === "1" && (
          <div role="status" className="status-box ok" style={{ marginBottom: 14 }}>
            Đã đặt lại mật khẩu thành công. Vui lòng đăng nhập bằng mật khẩu mới.
          </div>
        )}

        {error && (
          <div role="alert" className="status-box err" style={{ marginBottom: 14 }}>
            <div>
              {diag === "OWNER_PW_LEN"
                ? "Biến môi trường ADMIN_PASSWORD trên máy chủ hiện ngắn hơn 12 ký tự. Vui lòng đặt ít nhất 12 ký tự rồi deploy lại hoặc dùng Quên mật khẩu."
                : diag === "P2021"
                  ? "Cơ sở dữ liệu của môi trường này chưa khởi tạo đủ bảng/schema phù hợp (P2021). Với Deploy Preview, hãy trỏ DATABASE_URL sang cơ sở dữ liệu thử nghiệm đã chạy schema (không trỏ vào dữ liệu chính thức)."
                  : "Không thể đăng nhập. Kiểm tra email/mật khẩu hoặc chọn Quên mật khẩu bên dưới."}
            </div>
            {diag && diag !== "OWNER_PW_LEN" && (
              <div style={{ marginTop: 4, fontSize: 12 }}>Mã chẩn đoán hệ thống: {diag}</div>
            )}
          </div>
        )}

        <form action={submit} style={{ display: "grid", gap: 14, marginTop: 18 }}>
          <label className="field">
            Email quản trị
            <input
              name="email"
              type="email"
              autoComplete="username"
              spellCheck={false}
              placeholder="name@example.com…"
              required
              maxLength={254}
            />
          </label>
          <div>
            <label className="field">
              Mật khẩu
              <input
                name="password"
                type="password"
                autoComplete="current-password"
                placeholder="Nhập mật khẩu…"
                required
                maxLength={128}
              />
            </label>
            <div className="forgot-row">
              <Link href="/forgot-password" className="forgot-link">
                Quên mật khẩu?
              </Link>
            </div>
          </div>
          <button className="btn" type="submit" style={{ minHeight: 46 }}>
            Đăng nhập hệ thống
          </button>
        </form>

        <div className="login-security-foot">
          <span>Phiên mã hóa HttpOnly</span>
          <span>·</span>
          <span>Phân quyền tối thiểu</span>
          <span>·</span>
          <span>iPhone · iPad · PC</span>
        </div>
      </div>
    </main>
  );
}
