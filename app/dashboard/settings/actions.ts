"use server";

import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { Role } from "@prisma/client";
import bcrypt from "bcryptjs";
import {
  OWNER_ID,
  currentUser,
  envPasswordFingerprint,
  getRequestIp,
  issueSessionCookie,
  matchesConfiguredAdminPassword,
  requireAdmin,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export type UserActionResult = { ok: boolean; message: string };

export async function changeOwnPasswordAction(
  _prev: UserActionResult | null,
  formData: FormData
): Promise<UserActionResult> {
  try {
    const sessionUser = await currentUser();
    if (!sessionUser) {
      return { ok: false, message: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại." };
    }
    const currentPassword = String(formData.get("currentPassword") ?? "");
    const newPassword = String(formData.get("newPassword") ?? "");
    const confirmPassword = String(formData.get("confirmPassword") ?? "");

    if (!currentPassword || currentPassword.length > 128) {
      return { ok: false, message: "Vui lòng nhập mật khẩu hiện tại." };
    }
    if (newPassword.length < 12 || newPassword.length > 128) {
      return { ok: false, message: "Mật khẩu mới phải có từ 12 đến 128 ký tự." };
    }
    if (newPassword !== confirmPassword) {
      return { ok: false, message: "Mật khẩu mới nhập lại không khớp." };
    }
    if (newPassword === currentPassword) {
      return { ok: false, message: "Mật khẩu mới phải khác mật khẩu hiện tại." };
    }

    const dbUser = await prisma.user.findUnique({ where: { id: sessionUser.id } });
    if (!dbUser?.active) {
      return { ok: false, message: "Tài khoản không khả dụng." };
    }

    const ip = await getRequestIp();
    let verifiedCurrent = false;
    if (dbUser.passwordHash && (await bcrypt.compare(currentPassword, dbUser.passwordHash))) {
      verifiedCurrent = true;
    } else if (dbUser.role === "ADMIN" && matchesConfiguredAdminPassword(currentPassword)) {
      const fp = envPasswordFingerprint();
      const superseded = fp
        ? await prisma.auditLog.findFirst({
            where: {
              userId: dbUser.id,
              action: { in: ["PASSWORD_CHANGE", "PASSWORD_RESET_COMPLETE"] },
              entityId: fp,
            },
            select: { id: true },
          })
        : null;
      if (!superseded) verifiedCurrent = true;
    }

    if (!verifiedCurrent) {
      await prisma.auditLog.create({
        data: {
          userId: dbUser.id,
          action: "PASSWORD_CHANGE_FAILED",
          entity: "User",
          ipAddress: ip,
        },
      });
      return { ok: false, message: "Mật khẩu hiện tại không chính xác." };
    }

    const newHash = await bcrypt.hash(newPassword, 12);
    const fp = envPasswordFingerprint();
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: dbUser.id },
        data: { passwordHash: newHash },
      });
      await tx.auditLog.create({
        data: {
          userId: dbUser.id,
          action: "PASSWORD_CHANGE",
          entity: "User",
          entityId: dbUser.id,
          ipAddress: ip,
        },
      });
      if (fp && dbUser.role === "ADMIN") {
        await tx.auditLog.create({
          data: {
            userId: dbUser.id,
            action: "PASSWORD_CHANGE",
            entity: "User",
            entityId: fp,
            ipAddress: ip,
          },
        });
      }
    });

    await issueSessionCookie(dbUser.id, dbUser.role);
    revalidatePath("/dashboard/settings");
    return { ok: true, message: "Đã đổi mật khẩu thành công." };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "";
    if (/not authorized|permission denied/i.test(msg)) {
      return {
        ok: false,
        message:
          "Quyền kết nối CSDL Supabase hiện chưa cho phép cập nhật bảng User (Mã: DB_PERMISSION).",
      };
    }
    return { ok: false, message: "Không thể đổi mật khẩu lúc này. Vui lòng thử lại." };
  }
}

export async function createUserAction(
  _prev: UserActionResult | null,
  formData: FormData
): Promise<UserActionResult> {
  try {
    const admin = await requireAdmin();
    const email = String(formData.get("email") ?? "").trim().toLowerCase();
    const displayName = String(formData.get("displayName") ?? "").trim();
    const password = String(formData.get("password") ?? "");
    const rawRole = String(formData.get("role") ?? "VIEWER");
    const role = rawRole === "EDITOR" ? Role.EDITOR : rawRole === "ADMIN" ? Role.ADMIN : Role.VIEWER;

    if (!email || email.length > 254 || !displayName || displayName.length > 100) {
      return { ok: false, message: "Thông tin email hoặc tên hiển thị không hợp lệ." };
    }
    if (password.length < 12 || password.length > 128) {
      return { ok: false, message: "Mật khẩu phải từ 12 đến 128 ký tự." };
    }

    const passwordHash = await bcrypt.hash(password, 12);
    await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: { email, displayName, passwordHash, role, active: true },
      });
      await tx.auditLog.create({
        data: { userId: admin.id, action: "USER_CREATE", entity: "User", entityId: created.id },
      });
    });
    revalidatePath("/dashboard/settings");
    return { ok: true, message: `Đã tạo tài khoản ${email} (${role}).` };
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";
    if (code === "P2002") {
      return { ok: false, message: "Email này đã tồn tại trong hệ thống." };
    }
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Không thể tạo tài khoản.",
    };
  }
}

export async function toggleUserActiveAction(formData: FormData) {
  const admin = await requireAdmin();
  const targetId = String(formData.get("userId") ?? "");
  if (!targetId || targetId === OWNER_ID || targetId === admin.id) {
    throw new Error("Không thể tự khóa hoặc vô hiệu hóa tài khoản chủ sở hữu.");
  }
  await prisma.$transaction(async (tx) => {
    const existing = await tx.user.findUnique({ where: { id: targetId } });
    if (!existing) throw new Error("Không tìm thấy tài khoản.");
    await tx.user.update({ where: { id: targetId }, data: { active: !existing.active } });
    await tx.auditLog.create({
      data: { userId: admin.id, action: existing.active ? "USER_DISABLE" : "USER_ENABLE", entity: "User", entityId: targetId },
    });
  });
  revalidatePath("/dashboard/settings");
}

export async function changeUserRoleAction(formData: FormData) {
  const admin = await requireAdmin();
  const targetId = String(formData.get("userId") ?? "");
  const rawRole = String(formData.get("role") ?? "VIEWER");
  if (!targetId || targetId === OWNER_ID || targetId === admin.id) {
    throw new Error("Không thể đổi vai trò tài khoản chủ sở hữu hoặc chính mình.");
  }
  const role = rawRole === "ADMIN" ? Role.ADMIN : rawRole === "EDITOR" ? Role.EDITOR : Role.VIEWER;
  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: targetId }, data: { role } });
    await tx.auditLog.create({
      data: { userId: admin.id, action: "USER_ROLE_" + role, entity: "User", entityId: targetId },
    });
  });
  revalidatePath("/dashboard/settings");
}

export type RestoreResult = {
  ok: boolean;
  mode: "verify" | "restore";
  message: string;
  checksumValid?: boolean;
  counts?: Record<string, number>;
};

export async function processBackupAction(
  _prev: RestoreResult | null,
  formData: FormData
): Promise<RestoreResult> {
  try {
    const admin = await requireAdmin();
    const mode = formData.get("mode") === "restore" ? "restore" : "verify";
    const file = formData.get("backupFile");
    if (!(file instanceof File) || file.size === 0) {
      return { ok: false, mode, message: "Vui lòng chọn tệp sao lưu JSON hợp lệ." };
    }
    if (file.size > 5 * 1024 * 1024) {
      return { ok: false, mode, message: "Tệp sao lưu vượt quá giới hạn 5 MB." };
    }

    const parsed = JSON.parse(await file.text());
    if (!parsed || typeof parsed !== "object" || !parsed.data || typeof parsed.checksum !== "string") {
      return { ok: false, mode, message: "Cấu trúc tệp sao lưu không hợp lệ." };
    }

    const expectedChecksum = createHash("sha256")
      .update(JSON.stringify(parsed.data))
      .digest("hex");
    if (expectedChecksum !== parsed.checksum) {
      return {
        ok: false,
        mode,
        checksumValid: false,
        message: "Cảnh báo: Mã kiểm tra toàn vẹn SHA-256 không khớp. Tệp có thể đã bị chỉnh sửa hoặc hỏng.",
      };
    }

    const d = parsed.data as Record<string, unknown[]>;
    const list = (key: string) => (Array.isArray(d[key]) ? d[key] : []);
    const counts = {
      households: list("households").length,
      residents: list("residents").length,
      militaryRecords: list("militaryRecords").length,
      youthMembers: list("youthMembers").length,
      landRecords: list("landRecords").length,
      socialAccounts: list("socialAccounts").length,
      socialPosts: list("socialPosts").length,
      documentRecords: list("documentRecords").length,
    };

    if (mode === "verify") {
      return {
        ok: true,
        mode: "verify",
        checksumValid: true,
        counts,
        message: "Tệp sao lưu hợp lệ và khớp mã kiểm tra toàn vẹn SHA-256. Chưa có thay đổi nào được ghi vào cơ sở dữ liệu.",
      };
    }

    await prisma.$transaction(async (tx) => {
      for (const item of list("households") as any[]) {
        await tx.household.upsert({
          where: { id: String(item.id) },
          update: {},
          create: {
            id: String(item.id),
            householdNo: item.householdNo ?? null,
            headName: String(item.headName),
            address: item.address ?? null,
            area: item.area ?? null,
            phone: item.phone ?? null,
            notes: item.notes ?? null,
            status: item.status ?? "ACTIVE",
          },
        });
      }
      // Restore residents in two passes so self-referencing fatherId/motherId always resolve cleanly.
      const residents = list("residents") as any[];
      for (const item of residents) {
        await tx.resident.upsert({
          where: { id: String(item.id) },
          update: {},
          create: {
            id: String(item.id),
            householdId: String(item.householdId),
            fullName: String(item.fullName),
            birthDate: item.birthDate ? new Date(item.birthDate) : null,
            gender: item.gender ?? null,
            relationship: item.relationship ?? null,
            notes: item.notes ?? null,
          },
        });
      }
      for (const item of residents) {
        if (item.fatherId || item.motherId) {
          await tx.resident.update({
            where: { id: String(item.id) },
            data: {
              fatherId: item.fatherId ? String(item.fatherId) : null,
              motherId: item.motherId ? String(item.motherId) : null,
            },
          });
        }
      }
      for (const item of list("militaryRecords") as any[]) {
        await tx.militaryRecord.upsert({
          where: { id: String(item.id) },
          update: {},
          create: {
            id: String(item.id),
            residentId: item.residentId ?? null,
            fullName: String(item.fullName),
            birthYear: item.birthYear ?? null,
            address: item.address ?? null,
            phone: item.phone ?? null,
            category: item.category ?? null,
            status: item.status ?? null,
            reviewYear: item.reviewYear ?? null,
            notes: item.notes ?? null,
          },
        });
      }
      for (const item of list("youthMembers") as any[]) {
        await tx.youthMember.upsert({
          where: { id: String(item.id) },
          update: {},
          create: {
            id: String(item.id),
            residentId: item.residentId ?? null,
            fullName: String(item.fullName),
            birthYear: item.birthYear ?? null,
            phone: item.phone ?? null,
            position: item.position ?? null,
            unionStatus: item.unionStatus ?? null,
            notes: item.notes ?? null,
          },
        });
      }
      for (const item of list("landRecords") as any[]) {
        await tx.landRecord.upsert({
          where: { id: String(item.id) },
          update: {},
          create: {
            id: String(item.id),
            mapSheetNo: item.mapSheetNo ?? null,
            parcelNo: item.parcelNo ?? null,
            areaM2: item.areaM2 ?? null,
            landType: item.landType ?? null,
            relatedName: item.relatedName ?? null,
            location: item.location ?? null,
            documentRef: item.documentRef ?? null,
            notes: item.notes ?? null,
          },
        });
      }
      for (const item of list("socialAccounts") as any[]) {
        await tx.socialAccount.upsert({
          where: { id: String(item.id) },
          update: {},
          create: {
            id: String(item.id),
            platform: item.platform ?? "OTHER",
            name: String(item.name),
            url: item.url ?? null,
            manager: item.manager ?? null,
            purpose: item.purpose ?? null,
            memberCount: item.memberCount ?? null,
            notes: item.notes ?? null,
          },
        });
      }
      for (const item of list("socialPosts") as any[]) {
        await tx.socialPost.upsert({
          where: { id: String(item.id) },
          update: {},
          create: {
            id: String(item.id),
            title: String(item.title),
            platform: item.platform ?? "OTHER",
            plannedAt: item.plannedAt ? new Date(item.plannedAt) : null,
            status: item.status ?? "DRAFT",
            content: item.content ?? null,
            campaign: item.campaign ?? null,
          },
        });
      }
      for (const item of list("documentRecords") as any[]) {
        await tx.documentRecord.upsert({
          where: { id: String(item.id) },
          update: {},
          create: {
            id: String(item.id),
            code: item.code ?? null,
            title: String(item.title),
            documentType: item.documentType ?? null,
            direction: item.direction ?? null,
            issuedAt: item.issuedAt ? new Date(item.issuedAt) : null,
            receivedAt: item.receivedAt ? new Date(item.receivedAt) : null,
            status: item.status ?? null,
            summary: item.summary ?? null,
            fileKey: item.fileKey ?? null,
          },
        });
      }
      await tx.auditLog.create({
        data: {
          userId: admin.id,
          action: "BACKUP_RESTORE",
          entity: "System",
          entityId: parsed.checksum.slice(0, 16),
        },
      });
    });

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/settings");
    return {
      ok: true,
      mode: "restore",
      checksumValid: true,
      counts,
      message: "Đã phục hồi bổ sung an toàn các bản ghi còn thiếu từ tệp sao lưu (bảo toàn dữ liệu hiện có).",
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Không thể xử lý tệp sao lưu.";
    return { ok: false, mode: "verify", message };
  }
}
