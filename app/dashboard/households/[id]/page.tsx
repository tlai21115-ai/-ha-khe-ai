import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { currentUser, requireEditor } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { FullscreenModuleShell } from "@/app/components/FullscreenModuleShell";
import { HouseholdMemberImportPanel } from "@/app/components/HouseholdMemberImportPanel";

async function addMember(householdId: string, entryId: string, form: FormData) {
  "use server";
  const user = await requireEditor();
  const fullName = String(form.get("fullName") ?? "").trim();
  const relationship = String(form.get("relationship") ?? "").trim();
  const rawDate = String(form.get("birthDate") ?? "");
  const birthDate = rawDate ? new Date(rawDate + "T00:00:00Z") : null;
  if (!fullName || fullName.length > 150 || relationship.length > 100) {
    throw new Error("Vui lòng kiểm tra họ tên và quan hệ với chủ hộ.");
  }
  if (
    birthDate &&
    (!/^\d{4}-\d{2}-\d{2}$/.test(rawDate) ||
      !Number.isFinite(birthDate.getTime()) ||
      birthDate.toISOString().slice(0, 10) !== rawDate ||
      birthDate > new Date())
  ) {
    throw new Error("Ngày sinh không hợp lệ.");
  }
  await prisma.$transaction(async (tx) => {
    const saved = await tx.resident.createMany({
      data: [{ id: entryId, householdId, fullName, birthDate, relationship: relationship || null }],
      skipDuplicates: true,
    });
    if (saved.count) {
      await tx.auditLog.create({
        data: { userId: user.id, action: "CREATE", entity: "resident", entityId: entryId },
      });
    }
  });
  revalidatePath("/dashboard");
  revalidatePath(`/dashboard/households/${householdId}`);
  redirect(`/dashboard/households/${householdId}`);
}

export default async function HouseholdPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/login");
  const { id } = await params;
  const household = await prisma.household.findUnique({
    where: { id },
    include: { members: { orderBy: [{ fullName: "asc" }, { id: "asc" }] } },
  });
  if (!household) notFound();

  return (
    <FullscreenModuleShell
      eyebrow="CHI TIẾT HỘ GIA ĐÌNH"
      title={`Hộ ông/bà ${household.headName}`}
      closeHref="/dashboard/households"
    >
      <div className="toolbar-row" style={{ marginBottom: 12 }}>
        <Link className="btn secondary" href="/dashboard/households">
          ← Quay lại danh sách hộ
        </Link>
        {household.householdNo && <span className="pill">Mã hộ: {household.householdNo}</span>}
      </div>

      <p className="muted">
        {[household.address, household.area, household.phone && `SĐT: ${household.phone}`]
          .filter(Boolean)
          .join(" · ") || "Chưa có thông tin địa chỉ chi tiết"}
      </p>

      {["ADMIN", "EDITOR"].includes(user.role) && (
        <section className="card section">
          <div className="sectionhead">
            <h2>Thêm thành viên</h2>
            <span className="pill">Gắn trực tiếp vào hộ</span>
          </div>
          <form action={addMember.bind(null, household.id, randomUUID())} className="recordform">
            <label className="field">
              Họ và tên
              <input name="fullName" required maxLength={150} />
            </label>
            <label className="field">
              Ngày sinh
              <input name="birthDate" type="date" max={new Date().toISOString().slice(0, 10)} />
            </label>
            <label className="field">
              Quan hệ với chủ hộ
              <input name="relationship" maxLength={100} />
            </label>
            <button className="btn" type="submit">
              Lưu thành viên
            </button>
          </form>
        </section>
      )}

      {["ADMIN", "EDITOR"].includes(user.role) && (
        <section className="card section">
          <div className="sectionhead">
            <h2>Nhập nhiều thành viên</h2>
          </div>
          <HouseholdMemberImportPanel householdId={household.id} />
        </section>
      )}

      <section className="card section">
        <div className="sectionhead">
          <h2>Thành viên đã liên kết ({household.members.length})</h2>
        </div>
        {household.members.length ? (
          <ul className="search-result-list">
            {household.members.map((member) => (
              <li key={member.id}>
                <strong>{member.fullName}</strong>
                <div className="result-member">
                  {member.birthDate && Number.isFinite(member.birthDate.getTime())
                    ? member.birthDate.toLocaleDateString("vi-VN", { timeZone: "UTC" })
                    : "Chưa có ngày sinh"}{" "}
                  · {member.relationship || "Chưa rõ quan hệ"}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">Chưa có nhân khẩu liên kết với hộ này.</p>
        )}
      </section>
    </FullscreenModuleShell>
  );
}
