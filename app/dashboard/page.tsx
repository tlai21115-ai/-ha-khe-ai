import type { Prisma } from "@prisma/client";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { modules } from "@/lib/modules";
import { prisma } from "@/lib/prisma";

function birthDate(query: string) {
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(query);
  if (!match) return undefined;
  const [, day, month, year] = match.map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? date : undefined;
}

export default async function Dashboard({searchParams}: {searchParams: Promise<{q?: string}>}) {
  if (!await currentUser()) redirect("/login");
  const { q } = await searchParams;
  const query = typeof q === "string" ? q.trim().slice(0, 100) : "";
  const date = birthDate(query);
  const contains = (value: string) => ({
    contains: value.replace(/[\\%_]/g, "\\$&"), mode: "insensitive" as const,
  });
  const parts = query.split(/[,;–—]+|\s+-\s+/u).map(part => part.trim()).filter(Boolean);
  const labels = parts.map(part => /^(tên|ten|bố|bo|cha|mẹ|me)\s+(.+)$/iu.exec(part));
  const familySearch = labels.some(Boolean);
  let resident: Prisma.ResidentWhereInput;
  if (familySearch) {
    resident = { AND: parts.map((part, index) => {
      const label = labels[index];
      const fullName = contains(label?.[2] ?? part);
      switch (label?.[1].toLowerCase()) {
        case "bố": case "bo": case "cha": return { father: { is: { fullName } } };
        case "mẹ": case "me": return { mother: { is: { fullName } } };
        default: return { fullName };
      }
    }) };
  } else {
    resident = date ? { birthDate: date } : { fullName: contains(query) };
  }
  const memberMatch = { members: { some: resident } };
  const households = query ? await prisma.household.findMany({
    where: familySearch ? memberMatch : { OR: [{ headName: contains(query) }, memberMatch] },
    select: { id: true, headName: true, area: true, members: {
      where: resident, select: {id:true, fullName:true, relationship:true}
    }},
    orderBy: [{ headName:"asc" }, {id:"asc"}], take: 51,
  }) : [];
  return <>
    <section className="village-hero"><p>HÀ KHÊ AI · 3.0 PROFESSIONAL</p><h1>Trung tâm điều hành thôn Hà Khê</h1>
      <form role="search" action="/dashboard"><label htmlFor="home-query">Tra cứu chủ hộ và nhân khẩu</label>
        <div><input id="home-query" name="q" defaultValue={query} maxLength={100} placeholder="Họ tên hoặc ngày sinh (dd/mm/yyyy)"/><button className="btn">Tìm</button></div>
        <small>Tìm theo gia đình, ví dụ “tên Hoa – bố Thế – mẹ Định”.</small>
      </form>
    </section>
    {query && <section className="card section"><h2>Kết quả tra cứu</h2>
      {households.length === 0 ? <p>Chưa tìm thấy hộ hoặc nhân khẩu phù hợp.</p> :
        <ul>{households.slice(0,50).map(h => <li key={h.id}><Link href={`/dashboard/households/${h.id}`}>Chủ hộ {h.headName}{h.area && ` · ${h.area}`}</Link>
          {h.members.map(m => <div key={m.id}>{m.fullName} · {m.relationship || "Chưa rõ quan hệ"}</div>)}</li>)}</ul>}
      {households.length > 50 && <p>Hiển thị 50 hộ đầu tiên. Nhập tên đầy đủ để thu hẹp kết quả.</p>}
    </section>}
    <nav className="home-groups" aria-label="Nhóm ứng dụng"><a href="#operations">Nghiệp vụ</a><a href="#tools">Công cụ</a><a href="#system">Hệ thống</a></nav>
    <section id="operations"><h2>Nghiệp vụ</h2><div className="modulegrid">{Object.entries(modules).map(([key,m]) =>
      <Link className="modulecard" key={key} href={`/dashboard/${key}`}>{m.title}</Link>)}</div></section>
    <section id="tools"><h2>Công cụ</h2><Link className="btn secondary" href="/dashboard/assistant">Trợ lý AI</Link></section>
    <section id="system"><h2>Hệ thống</h2><Link className="btn secondary" href="/dashboard/settings">Cài đặt và tài khoản</Link></section>
  </>;
}
