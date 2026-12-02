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
    console.error("HÀ KHÊ AI password reset service", error instanceof Error ? error.name : "ERR");
    return {
      ok: false,
      message: "Không thể gửi email xác minh lúc này. Vui lòng kiểm tra cấu hình dịch vụ email hệ thống.",
    };
  }
}
