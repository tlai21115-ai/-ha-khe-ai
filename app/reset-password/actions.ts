"use server";

import { redirect } from "next/navigation";
import type { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import {
  envPasswordFingerprint,
  getRequestIp,
  logout,
  verifyPasswordResetToken,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export type ResetPasswordState = {
  ok: boolean;
  message: string;
};

export async function confirmPasswordResetAction(
  _prev: ResetPasswordState | null,
  formData: FormData
): Promise<ResetPasswordState> {
  const token = String(formData.get("token") ?? "");
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");

  if (password.length < 12 || password.length > 128) {
    return { ok: false, message: "Mật khẩu mới phải có từ 12 đến 128 ký tự." };
  }
  if (password !== confirmPassword) {
    return { ok: false, message: "Mật khẩu nhập lại không khớp." };
  }

  let succeeded = false;
  try {
    const verified = await verifyPasswordResetToken(token);
    if (!verified) {
      return {
        ok: false,
        message: "Liên kết xác minh không hợp lệ, đã hết hạn (15 phút) hoặc đã được sử dụng.",
      };
    }

    const ip = await getRequestIp();
    const newHash = await bcrypt.hash(password, 10);
    const fp = envPasswordFingerprint();

    const ops: Prisma.PrismaPromise<unknown>[] = [
      prisma.user.update({
        where: { id: verified.user.id },
        data: { passwordHash: newHash },
      }),
      prisma.auditLog.create({
        data: {
          userId: verified.user.id,
          action: "PASSWORD_RESET_COMPLETE",
          entity: "User",
          entityId: `jti:${verified.jti}`,
          ipAddress: ip,
        },
      }),
    ];

    if (fp && verified.user.role === "ADMIN") {
      ops.push(
        prisma.auditLog.create({
          data: {
            userId: verified.user.id,
            action: "PASSWORD_RESET_COMPLETE",
            entity: "User",
            entityId: fp,
            ipAddress: ip,
          },
        })
      );
    }

    await prisma.$transaction(ops);
    await logout();
    succeeded = true;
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
    let diag = "RESET_CONFIRM";
    if (/^P\d{4}$/.test(code)) diag = code;
    else if (/Environment variable not found: DATABASE_URL/i.test(msg)) diag = "DB_CONFIG";
    else if (/can't reach database server|connection timed out/i.test(msg)) diag = "DB_CONNECT";
    else if (/tenant or user not found|authentication failed|password authentication failed/i.test(msg))
      diag = "DB_CREDENTIAL";
    else if (/not authorized|permission denied/i.test(msg)) diag = "DB_PERMISSION";
    else if (/TLS|SSL certificate/i.test(msg)) diag = "DB_TLS";
    else if (/query engine|libquery_engine|libssl\.so/i.test(msg)) diag = "DB_ENGINE";
    else if (error instanceof Error && error.name === "PrismaClientInitializationError") diag = "DB_INIT";
    else if (msg === "AUTH_SECRET phải có ít nhất 32 ký tự") diag = "SESSION_CONFIG";

    console.error("HÀ KHÊ AI reset confirm service", diag);
    if (diag === "DB_PERMISSION") {
      return {
        ok: false,
        message:
          "Quyền kết nối CSDL Supabase hiện chưa cho phép cập nhật bảng User (Mã chẩn đoán: DB_PERMISSION). Bạn vẫn có thể đăng nhập bằng ADMIN_PASSWORD trên Netlify, hoặc cấp quyền UPDATE bảng User trên Supabase.",
      };
    }
    return {
      ok: false,
      message: `Không thể đặt lại mật khẩu lúc này (Mã chẩn đoán: ${diag}). Vui lòng thử lại.`,
    };
  }

  if (succeeded) {
    redirect("/login?reset=1");
  }
  return { ok: true, message: "Đã đặt lại mật khẩu." };
}
