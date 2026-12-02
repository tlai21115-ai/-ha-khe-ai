"use server";

import { redirect } from "next/navigation";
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
    const newHash = await bcrypt.hash(password, 12);
    const fp = envPasswordFingerprint();

    const ok = await prisma.$transaction(async (tx) => {
      const used = await tx.auditLog.findFirst({
        where: {
          action: "PASSWORD_RESET_COMPLETE",
          entityId: `jti:${verified.jti}`,
        },
        select: { id: true },
      });
      if (used) return false;

      await tx.user.update({
        where: { id: verified.user.id },
        data: { passwordHash: newHash },
      });

      await tx.auditLog.create({
        data: {
          userId: verified.user.id,
          action: "PASSWORD_RESET_COMPLETE",
          entity: "User",
          entityId: `jti:${verified.jti}`,
          ipAddress: ip,
        },
      });

      if (fp && verified.user.role === "ADMIN") {
        await tx.auditLog.create({
          data: {
            userId: verified.user.id,
            action: "PASSWORD_RESET_COMPLETE",
            entity: "User",
            entityId: fp,
            ipAddress: ip,
          },
        });
      }
      return true;
    });

    if (!ok) {
      return { ok: false, message: "Liên kết xác minh này đã được sử dụng." };
    }

    await logout();
    succeeded = true;
  } catch {
    return { ok: false, message: "Không thể đặt lại mật khẩu lúc này. Vui lòng thử lại." };
  }

  if (succeeded) {
    redirect("/login?reset=1");
  }
  return { ok: true, message: "Đã đặt lại mật khẩu." };
}
