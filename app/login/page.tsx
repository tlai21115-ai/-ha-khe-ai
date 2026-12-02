import { redirect } from "next/navigation";
import { currentUser, login } from "@/lib/auth";
import { ThemeToggle } from "@/app/components/ThemeToggle";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  if (await currentUser()) redirect("/dashboard");
  const { error } = await searchParams;

  async function submit(data: FormData) {
    "use server";
    const email = String(data.get("email") ?? "").trim();
    const password = String(data.get("password") ?? "");
    if (!email || email.length > 254 || !password || password.length > 128) {
      redirect("/login?error=1");
    }
    let ok = false;
    try {
      ok = await login(email, password);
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
      console.error("HÀ KHÊ AI login service", reason);
    }
    redirect(ok ? "/dashboard" : "/login?error=1");
  }

  return (
    <main className="login">
      <div className="loginbox card">
        <div className="sectionhead" style={{ marginBottom: 8 }}>
          <span className="pill">3.0 PROFESSIONAL</span>
          <ThemeToggle />
        </div>
        <h1 className="heading" style={{ marginBottom: 4 }}>
          HÀ KHÊ AI
        </h1>
        <p className="muted" style={{ marginTop: 0, marginBottom: 18 }}>
          Đăng nhập trung tâm quản lý tổng hợp thôn Hà Khê
        </p>

        {error && (
          <p role="alert" className="status-box err" style={{ marginBottom: 14 }}>
            Không thể đăng nhập. Kiểm tra thông tin hoặc cấu hình hệ thống.
          </p>
        )}

        <form action={submit} style={{ display: "grid", gap: 14 }}>
          <label className="field">
            Email
            <input name="email" type="email" autoComplete="username" required maxLength={254} />
          </label>
          <label className="field">
            Mật khẩu
            <input name="password" type="password" autoComplete="current-password" required maxLength={128} />
          </label>
          <button className="btn" type="submit" style={{ minHeight: 44 }}>
            Đăng nhập
          </button>
        </form>
      </div>
    </main>
  );
}
