import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export default async function HouseholdPage({ params }: { params: Promise<{ id: string }> }) {
  if (!await currentUser()) redirect("/login");
  const { id } = await params;
  const household = await prisma.household.findUnique({
    where: { id },
    include: { members: { orderBy: [{ fullName: "asc" }, { id: "asc" }] } },
  });
  if (!household) notFound();
  return <>
    <Link className="btn secondary" href="/dashboard/households">Quay lại danh sách hộ</Link>
    <h1>Hộ ông/bà {household.headName}</h1>
    <p>{[household.address, household.area].filter(Boolean).join(" · ")}</p>
    <section className="card"><h2>Thành viên đã liên kết ({household.members.length})</h2>
      {household.members.length ? <ul>{household.members.map(member =>
        <li key={member.id}>{member.fullName} · {member.birthDate?.toLocaleDateString("vi-VN", {timeZone:"UTC"}) ?? "Chưa có ngày sinh"} · {member.relationship || "Chưa rõ quan hệ"}</li>
      )}</ul> : <p>Chưa có nhân khẩu liên kết với hộ này.</p>}
    </section>
  </>;
}
