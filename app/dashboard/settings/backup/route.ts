import { createHash } from "node:crypto";
import { currentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const headers = { "Cache-Control": "private, no-store" };
  const user = await currentUser();
  if (!user) {
    return new Response("Vui lòng đăng nhập.", { status: 401, headers });
  }
  if (user.role !== "ADMIN") {
    return new Response("Chỉ quản trị viên được phép xuất bản sao lưu.", { status: 403, headers });
  }

  const [
    households,
    residents,
    militaryRecords,
    youthMembers,
    landRecords,
    socialAccounts,
    socialPosts,
    documentRecords,
  ] = await Promise.all([
    prisma.household.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.resident.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.militaryRecord.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.youthMember.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.landRecord.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.socialAccount.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.socialPost.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.documentRecord.findMany({ orderBy: { createdAt: "asc" } }),
  ]);

  const data = {
    households,
    residents,
    militaryRecords,
    youthMembers,
    landRecords,
    socialAccounts,
    socialPosts,
    documentRecords,
  };

  const serializedData = JSON.stringify(data);
  const checksum = createHash("sha256").update(serializedData).digest("hex");

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      action: "BACKUP_EXPORT",
      entity: "System",
      entityId: checksum.slice(0, 16),
    },
  });

  const payload = {
    app: "HÀ KHÊ AI",
    version: "3.0-professional",
    exportedAt: new Date().toISOString(),
    checksum,
    counts: {
      households: households.length,
      residents: residents.length,
      militaryRecords: militaryRecords.length,
      youthMembers: youthMembers.length,
      landRecords: landRecords.length,
      socialAccounts: socialAccounts.length,
      socialPosts: socialPosts.length,
      documentRecords: documentRecords.length,
    },
    data,
  };

  const day = new Date().toISOString().slice(0, 10);
  return new Response(JSON.stringify(payload, null, 2), {
    headers: {
      ...headers,
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="ha-khe-backup-${day}.json"`,
    },
  });
}
