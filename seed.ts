import { PrismaClient, Role } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();
const OWNER_ID = "hakhe-official-owner";

async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  const displayName = process.env.ADMIN_NAME || "Quản trị viên HÀ KHÊ";
  if (!email || !password || password.length < 12) {
    throw new Error("Cần đặt ADMIN_EMAIL và ADMIN_PASSWORD (ít nhất 12 ký tự) trước khi seed.");
  }
  const passwordHash = await bcrypt.hash(password, 12);
  await prisma.$transaction(async (tx) => {
    const existingOwner = await tx.user.findUnique({ where: { id: OWNER_ID } });
    if (existingOwner) {
      await tx.user.update({
        where: { id: OWNER_ID },
        data: { email, passwordHash, displayName, role: Role.ADMIN, active: true },
      });
      return;
    }
    const existingByEmail = await tx.user.findUnique({ where: { email } });
    if (existingByEmail) {
      await tx.user.delete({ where: { id: existingByEmail.id } });
    }
    await tx.user.create({
      data: { id: OWNER_ID, email, passwordHash, displayName, role: Role.ADMIN, active: true },
    });
  });
  console.log("Đã tạo/cập nhật tài khoản quản trị:", email);
}

main().finally(async () => prisma.$disconnect());
