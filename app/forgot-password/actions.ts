"use server";

import { headers } from "next/headers";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { OWNER_ID, getRequestIp, issuePasswordResetToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  hasExternalEmailProvider,
  resolveSafeAppOrigin,
  sendPasswordResetEmail,
} from "@/app/lib/mailer";

export type ForgotPasswordState = {
  ok: boolean;
  message: string;
};

export async function requestPasswordResetAction(
  _prev: ForgotPasswordState | null,
  formData: FormData
): Promise<ForgotPasswordState> {
  const rawEmail = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!rawEmail || rawEmail.length > 254 || !rawEmail.includes("@")) {
    return { ok: false, message: "Vui lòng nhập địa chỉ email hợp lệ." };
  }

  try {
    const ip = await getRequestIp();
    const hostHeader = (await headers()).get("host");
    const { origin, isLocalLoopback } = resolveSafeAppOrigin(hostHeader);
    const windowStart = new Date(Date.now() - 15 * 60 * 1000);

    // Rate limit per IP (max 5 requests / 15 minutes)
    if (ip) {
      const ipCount = await prisma.auditLog.count({
        where: {
          action: "PASSWORD_RESET_REQUEST",
          ipAddress: ip,
          createdAt: { gte: windowStart },
        },
      });
      if (ipCount >= 5) {
        await prisma.auditLog.create({
          data: { action: "PASSWORD_RESET_RATE_LIMITED", entity: "User", ipAddress: ip },
        });
        return {
          ok: false,
          message: "Bạn đã gửi quá nhiều yêu cầu khôi phục. Vui lòng thử lại sau 15 phút.",
        };
      }
    }

    if (!isLocalLoopback && !hasExternalEmailProvider()) {
      await prisma.auditLog.create({
        data: { action: "PASSWORD_RESET_EMAIL_UNCONFIGURED", entity: "System", ipAddress: ip },
      });
      return {
        ok: false,
        message:
          "Hệ thống gửi email xác minh chưa được cấu hình biến môi trường (SMTP_HOST, SMTP_USER, SMTP_PASS hoặc RESEND_API_KEY) trên máy chủ.",
      };
    }

    const configuredEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const isOwner = Boolean(configuredEmail && rawEmail === configuredEmail);

    let user = isOwner
      ? (await prisma.user.findUnique({ where: { id: OWNER_ID } })) ??
        (await prisma.user.findUnique({ where: { email: rawEmail } }))
      : await prisma.user.findUnique({ where: { email: rawEmail } });

    // If ADMIN_EMAIL is configured on server but User table was never seeded yet,
    // safely provision the owner account with a high-entropy placeholder hash so email verification can recover it.
    if (!user && isOwner) {
      const placeholderHash = await bcrypt.hash(randomBytes(32).toString("hex"), 12);
      user = await prisma.user.create({
        data: {
          id: OWNER_ID,
          email: rawEmail,
          passwordHash: placeholderHash,
          displayName: process.env.ADMIN_NAME || "Quản trị viên HÀ KHÊ",
          role: "ADMIN",
          active: true,
        },
      });
    }

    if (user?.active) {
      // Rate limit per account (max 3 requests / 15 minutes)
      const userCount = await prisma.auditLog.count({
        where: {
          userId: user.id,
          action: "PASSWORD_RESET_REQUEST",
          createdAt: { gte: windowStart },
        },
      });
      if (userCount >= 3) {
        await prisma.auditLog.create({
          data: {
            userId: user.id,
            action: "PASSWORD_RESET_RATE_LIMITED",
            entity: "User",
            ipAddress: ip,
          },
        });
        return {
          ok: false,
          message: "Tài khoản này đã vượt giới hạn 3 lần yêu cầu trong 15 phút. Vui lòng kiểm tra hộp thư hoặc thử lại sau.",
        };
      }

      const recipientEmail = isOwner && configuredEmail ? configuredEmail : user.email;
      const { token, jti } = await issuePasswordResetToken(
        user.id,
        recipientEmail,
        user.passwordHash
      );
      const resetUrl = `${origin}/reset-password?token=${encodeURIComponent(token)}`;

      await sendPasswordResetEmail({
        to: recipientEmail,
        displayName: user.displayName,
        resetUrl,
        isLocalLoopback,
      });

      await prisma.auditLog.create({
        data: {
          userId: user.id,
          action: "PASSWORD_RESET_REQUEST",
          entity: "User",
          entityId: `jti:${jti}`,
          ipAddress: ip,
        },
      });
    } else {
      // Record anonymous request for IP rate limiting without revealing account existence
      await prisma.auditLog.create({
        data: {
          action: "PASSWORD_RESET_REQUEST",
          entity: "User",
          ipAddress: ip,
        },
      });
    }

    return {
      ok: true,
      message:
        "Nếu địa chỉ email thuộc tài khoản hợp lệ trên hệ thống, liên kết xác minh đặt lại mật khẩu (hiệu lực 15 phút) đã được gửi tới hộp thư của bạn.",
    };
  } catch (error) {
    const code =
      error && typeof error === "object"
        ? "errorCode" in error
          ? String(error.errorCode)
          : "code" in error
            ? String(error.code)
            : ""
        : "";
    const msg = error instanceof Error ? error.message : "";
    let diag = "RESET_SERVICE";
    if (/^P\d{4}$/.test(code)) diag = code;
    else if (code === "EAUTH" || /535|invalid login|username and password not accepted|badcredentials/i.test(msg))
      diag = "SMTP_AUTH";
    else if (code === "ETIMEDOUT" || /timeout/i.test(msg)) diag = "SMTP_TIMEOUT";
    else if (["ECONNREFUSED", "ENOTFOUND", "EAI_AGAIN", "ESOCKET", "ECONNRESET"].includes(code))
      diag = "SMTP_CONNECT";
    else if (/wrong version number|TLS|SSL certificate/i.test(msg)) diag = "SMTP_TLS";
    else if (/Environment variable not found: DATABASE_URL/i.test(msg)) diag = "DB_CONFIG";
    else if (/can't reach database server|connection timed out/i.test(msg)) diag = "DB_CONNECT";
    else if (/tenant or user not found|authentication failed|password authentication failed/i.test(msg))
      diag = "DB_CREDENTIAL";
    else if (/query engine|libquery_engine|libssl\.so/i.test(msg)) diag = "DB_ENGINE";
    else if (error instanceof Error && error.name === "PrismaClientInitializationError") diag = "DB_INIT";
    else if (msg === "AUTH_SECRET phải có ít nhất 32 ký tự") diag = "SESSION_CONFIG";
    else if (msg === "MAIL_MODULE_LOAD") diag = "MAIL_MODULE";

    console.error("HÀ KHÊ AI password reset service", diag);
    const hint =
      diag === "SMTP_AUTH"
        ? " Kiểm tra lại SMTP_USER (Gmail) và SMTP_PASS (phải là Mật khẩu ứng dụng 16 ký tự của Google)."
        : diag === "SMTP_TLS" || diag === "SMTP_CONNECT" || diag === "SMTP_TIMEOUT"
          ? " Kiểm tra lại SMTP_HOST (smtp.gmail.com) và SMTP_PORT (465)."
          : "";
    return {
      ok: false,
      message: `Không thể gửi email xác minh lúc này (Mã chẩn đoán: ${diag}).${hint}`,
    };
  }
}
