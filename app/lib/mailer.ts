import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const OFFICIAL_ORIGIN = "https://quanlyhakhe.netlify.app";

export function resolveSafeAppOrigin(hostHeader?: string | null): {
  origin: string;
  isLocalLoopback: boolean;
} {
  const h = (hostHeader ?? "").trim().toLowerCase();
  if (/^(localhost|127\.0\.0\.1)(:\d{2,5})?$/.test(h)) {
    return { origin: `http://${h}`, isLocalLoopback: true };
  }
  const configured = process.env.APP_URL?.trim().replace(/\/+$/, "");
  if (configured && /^https:\/\/[a-z0-9.-]+$/i.test(configured)) {
    return { origin: configured, isLocalLoopback: false };
  }
  return { origin: OFFICIAL_ORIGIN, isLocalLoopback: false };
}

export function hasExternalEmailProvider(): boolean {
  const hasSmtp = Boolean(
    process.env.SMTP_HOST?.trim() &&
      process.env.SMTP_USER?.trim() &&
      process.env.SMTP_PASS?.trim()
  );
  const hasResend = Boolean(process.env.RESEND_API_KEY?.trim());
  return hasSmtp || hasResend;
}

export async function sendPasswordResetEmail(params: {
  to: string;
  displayName: string;
  resetUrl: string;
  isLocalLoopback: boolean;
}): Promise<{ delivered: boolean; channel: "smtp" | "resend" | "local-dev" | "unconfigured" }> {
  const subject = "[HÀ KHÊ AI] Xác minh đặt lại mật khẩu tài khoản";
  const text = [
    `Xin chào ${params.displayName},`,
    "",
    "Hệ thống HÀ KHÊ AI 3.0 PROFESSIONAL vừa nhận được yêu cầu đặt lại mật khẩu cho tài khoản của bạn.",
    "Nhấn vào liên kết xác minh dưới đây để đặt mật khẩu mới (liên kết có hiệu lực trong 15 phút và chỉ sử dụng 1 lần):",
    "",
    params.resetUrl,
    "",
    "Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email này. Mật khẩu hiện tại của bạn vẫn an toàn.",
  ].join("\n");

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:20px;border:1px solid #dce7e1;border-radius:12px;color:#132820">
      <p style="font-size:12px;color:#166534;font-weight:700;margin:0 0 8px">HÀ KHÊ AI · 3.0 PROFESSIONAL</p>
      <h2 style="margin:0 0 12px">Xác minh đặt lại mật khẩu</h2>
      <p>Xin chào <strong>${escapeHtml(params.displayName)}</strong>,</p>
      <p>Hệ thống vừa nhận được yêu cầu đặt lại mật khẩu cho tài khoản của bạn. Liên kết dưới đây có hiệu lực trong <strong>15 phút</strong> và chỉ dùng được <strong>1 lần duy nhất</strong>:</p>
      <p style="margin:22px 0">
        <a href="${escapeHtml(params.resetUrl)}" style="background:#166534;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:700;display:inline-block">
          Xác minh &amp; Đặt lại mật khẩu
        </a>
      </p>
      <p style="font-size:12px;color:#5a7066;word-break:break-all">Hoặc sao chép liên kết: ${escapeHtml(params.resetUrl)}</p>
      <hr style="border:0;border-top:1px solid #dce7e1;margin:18px 0" />
      <p style="font-size:12px;color:#5a7066;margin:0">Nếu bạn không yêu cầu khôi phục mật khẩu, hãy bỏ qua email này.</p>
    </div>
  `;

  const rawHost = process.env.SMTP_HOST?.trim() ?? "";
  const smtpHost = rawHost.replace(/^https?:\/\//i, "").replace(/\/+$/, "").trim();
  const smtpUser = process.env.SMTP_USER?.trim() ?? "";
  const rawPass = process.env.SMTP_PASS ?? "";
  const isGmail =
    smtpHost.toLowerCase().includes("gmail") || smtpUser.toLowerCase().endsWith("@gmail.com");
  const smtpPass = isGmail ? rawPass.replace(/\s+/g, "") : rawPass.trim();

  if (smtpHost && smtpUser && smtpPass) {
    const nodemailer = await import("nodemailer");
    const createTransport =
      nodemailer.createTransport ?? nodemailer.default?.createTransport;
    if (typeof createTransport !== "function") {
      throw new Error("MAIL_MODULE_LOAD");
    }
    const port = Number(String(process.env.SMTP_PORT || "465").trim()) || 465;
    const from = process.env.SMTP_FROM?.trim() || `"HÀ KHÊ AI" <${smtpUser}>`;
    const transporter = createTransport({
      host: smtpHost,
      port,
      secure: port === 465,
      auth: { user: smtpUser, pass: smtpPass },
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 10000,
    });
    await transporter.sendMail({ from, to: params.to, subject, text, html });
    return { delivered: true, channel: "smtp" };
  }

  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (resendKey) {
    const from = process.env.EMAIL_FROM?.trim() || "HÀ KHÊ AI <onboarding@resend.dev>";
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from, to: [params.to], subject, text, html }),
    });
    if (!res.ok) {
      throw new Error("EMAIL_SEND_FAILED");
    }
    return { delivered: true, channel: "resend" };
  }

  if (params.isLocalLoopback) {
    const dir = path.join(process.cwd(), "private-data");
    await mkdir(dir, { recursive: true });
    await writeFile(
      path.join(dir, "dev-mail.json"),
      JSON.stringify(
        {
          to: params.to,
          subject,
          resetUrl: params.resetUrl,
          createdAt: new Date().toISOString(),
        },
        null,
        2
      ),
      "utf8"
    );
    return { delivered: true, channel: "local-dev" };
  }

  return { delivered: false, channel: "unconfigured" };
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => {
    switch (ch) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      default:
        return "&#39;";
    }
  });
}
