import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { normalizeSearch, searchHouseholds } from "@/lib/resident-search";
import { APP_CARDS, APP_GROUPS } from "@/app/lib/app-catalog";
import { AppIcon } from "@/app/components/AppIcon";
import { WidgetsBar } from "@/app/components/WidgetsBar";
import { CommandCenterMotion } from "@/app/components/CommandCenterMotion";

function birthDate(query: string) {
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(query);
  if (!match) return undefined;
  const [, day, month, year] = match.map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
    ? date
    : undefined;
}

export default async function Dashboard({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  if (!(await currentUser())) redirect("/login");
  const { q } = await searchParams;
  const query = typeof q === "string" ? q.trim().slice(0, 100) : "";
  const date = birthDate(query);
  const parts = query
    .split(/[,;–—]+|\s+-\s+/u)
    .map((part) => part.trim())
    .filter(Boolean);
  const familySearch = parts.some((part) =>
    /^(tên|ten|bố|bo|cha|mẹ|me|chủ hộ|chu ho)\s+(.+)$/iu.test(part)
  );

  const [
    militaryCount,
    householdCount,
    youthCount,
    landCount,
    socialCount,
    postCount,
    documentCount,
    auditCount,
  ] = await Promise.all([
    prisma.militaryRecord.count(),
    prisma.household.count(),
    prisma.youthMember.count(),
    prisma.landRecord.count(),
    prisma.socialAccount.count(),
    prisma.socialPost.count(),
    prisma.documentRecord.count(),
    prisma.auditLog.count(),
  ]);

  const counts = {
    militaryRecord: militaryCount,
    household: householdCount,
    youthMember: youthCount,
    landRecord: landCount,
    socialAccount: socialCount,
    socialPost: postCount,
    documentRecord: documentCount,
    auditLog: auditCount,
  };

  let matchedHouseholds: {
    id: string;
    headName: string;
    householdNo: string | null;
    area: string | null;
    members: { id: string; fullName: string; relationship: string | null; birthDate: Date | null }[];
  }[] = [];

  let matchedExtras: { module: string; label: string; href: string; detail: string }[] = [];

  if (query) {
    if (date) {
      matchedHouseholds = await prisma.household.findMany({
        where: { members: { some: { birthDate: date } } },
        select: {
          id: true,
          headName: true,
          householdNo: true,
          area: true,
          members: {
            where: { birthDate: date },
            select: { id: true, fullName: true, relationship: true, birthDate: true },
          },
        },
        orderBy: [{ headName: "asc" }, { id: "asc" }],
        take: 51,
      });
    } else {
      const allHouseholds = await prisma.household.findMany({
        select: {
          id: true,
          headName: true,
          householdNo: true,
          area: true,
          address: true,
          phone: true,
          members: {
            select: {
              id: true,
              fullName: true,
              relationship: true,
              birthDate: true,
              fatherId: true,
              motherId: true,
            },
          },
        },
        orderBy: [{ headName: "asc" }, { id: "asc" }],
      });
      const filtered = searchHouseholds(allHouseholds, query);
      const normQuery = normalizeSearch(query);
      matchedHouseholds = filtered.slice(0, 51).map((h) => ({
        id: h.id,
        headName: h.headName,
        householdNo: h.householdNo,
        area: h.area,
        members: familySearch
          ? h.members
          : h.members.filter((m) => normalizeSearch(m.fullName).includes(normQuery)),
      }));

      if (!familySearch && normQuery.length >= 2) {
        const [mil, youth, land, docs] = await Promise.all([
          prisma.militaryRecord.findMany({ take: 200, orderBy: { updatedAt: "desc" } }),
          prisma.youthMember.findMany({ take: 200, orderBy: { updatedAt: "desc" } }),
          prisma.landRecord.findMany({ take: 200, orderBy: { updatedAt: "desc" } }),
          prisma.documentRecord.findMany({ take: 200, orderBy: { updatedAt: "desc" } }),
        ]);
        for (const r of mil) {
          if (normalizeSearch(`${r.fullName} ${r.status ?? ""} ${r.category ?? ""}`).includes(normQuery)) {
            matchedExtras.push({
              module: "Quân sự",
              label: r.fullName,
              href: `/dashboard/military?edit=${encodeURIComponent(r.id)}#record-form`,
              detail: [r.birthYear, r.status].filter(Boolean).join(" · "),
            });
          }
        }
        for (const r of youth) {
          if (normalizeSearch(`${r.fullName} ${r.position ?? ""}`).includes(normQuery)) {
            matchedExtras.push({
              module: "Đoàn thanh niên",
              label: r.fullName,
              href: `/dashboard/youth?edit=${encodeURIComponent(r.id)}#record-form`,
              detail: [r.position, r.unionStatus].filter(Boolean).join(" · "),
            });
          }
        }
        for (const r of land) {
          if (normalizeSearch(`${r.relatedName ?? ""} ${r.parcelNo ?? ""} ${r.location ?? ""}`).includes(normQuery)) {
            matchedExtras.push({
              module: "Đất đai",
              label: r.relatedName || `Thửa ${r.parcelNo ?? "—"}`,
              href: `/dashboard/land?edit=${encodeURIComponent(r.id)}#record-form`,
              detail: [`Tờ ${r.mapSheetNo ?? "—"}`, `Thửa ${r.parcelNo ?? "—"}`].join(" · "),
            });
          }
        }
        for (const r of docs) {
          if (normalizeSearch(`${r.title} ${r.code ?? ""}`).includes(normQuery)) {
            matchedExtras.push({
              module: "Văn bản",
              label: r.title,
              href: `/dashboard/documents?edit=${encodeURIComponent(r.id)}#record-form`,
              detail: [r.code, r.status].filter(Boolean).join(" · "),
            });
          }
        }
        matchedExtras = matchedExtras.slice(0, 12);
      }
    }
  }

  return (
    <CommandCenterMotion>
      <section className="village-hero cc-hero" id="smart-search">
        <div className="hero-top-row">
          <p className="hero-kicker">HÀ KHÊ AI · 3.1 MOTION UI</p>
          <span className="hero-live-pill">
            {householdCount} hộ · {militaryCount + youthCount + landCount + documentCount} hồ sơ chuyên đề
          </span>
        </div>
        <div className="motion-orb" aria-hidden="true"><span /><span /><b>AI</b></div>
        <h1>Trung tâm điều hành thôn Hà Khê</h1>

        <form role="search" action="/dashboard" className="hero-search-form">
          <label htmlFor="home-query">Tra cứu thông minh & quan hệ gia đình</label>
          <div className="hero-search-row">
            <input
              id="home-query"
              name="q"
              defaultValue={query}
              maxLength={100}
              placeholder="Tên không dấu/có dấu, mã hộ, SĐT, ngày sinh (dd/mm/yyyy)..."
            />
            <button className="btn" type="submit">
              Tìm kiếm
            </button>
          </div>
          <small>
            Hỗ trợ tìm theo quan hệ gia đình: “tên Hoa – bố Thế – mẹ Định” hoặc “chủ hộ An – tên Hoa”.
          </small>
        </form>

        <div className="hero-hints" aria-label="Gợi ý tra cứu nhanh">
          <Link href="/dashboard?q=t%C3%AAn+Hoa+%E2%80%93+b%E1%BB%91+Th%E1%BA%BF+%E2%80%93+m%E1%BA%B9+%C4%90%E1%BB%8Bnh">
            tên Hoa – bố Thế – mẹ Định
          </Link>
          <Link href="/dashboard?q=04%2F06%2F2001">04/06/2001</Link>
          <Link href="/dashboard?q=X%C3%B3m+1">Xóm 1</Link>
        </div>
      </section>

      {query && (
        <section className="card section search-results-card">
          <div className="sectionhead">
            <h2>Kết quả tra cứu: “{query}”</h2>
            <Link className="btn secondary" href="/dashboard">
              Xóa bộ lọc
            </Link>
          </div>

          {matchedHouseholds.length === 0 && matchedExtras.length === 0 ? (
            <p className="muted">Chưa tìm thấy hộ, nhân khẩu hoặc hồ sơ phù hợp.</p>
          ) : (
            <>
              {matchedHouseholds.length > 0 && (
                <ul className="search-result-list">
                  {matchedHouseholds.slice(0, 50).map((h) => (
                    <li key={h.id}>
                      <Link href={`/dashboard/households/${h.id}`} className="result-head-link">
                        Chủ hộ {h.headName}
                        {h.householdNo ? ` (${h.householdNo})` : ""}
                        {h.area ? ` · ${h.area}` : ""}
                      </Link>
                      {h.members.map((m) => (
                        <div key={m.id} className="result-member">
                          {m.fullName} · {m.relationship || "Chưa rõ quan hệ"}
                          {m.birthDate
                            ? ` · ${m.birthDate.toLocaleDateString("vi-VN", { timeZone: "UTC" })}`
                            : ""}
                        </div>
                      ))}
                    </li>
                  ))}
                </ul>
              )}
              {matchedHouseholds.length > 50 && (
                <p className="muted">Hiển thị 50 hộ đầu tiên. Nhập tên đầy đủ để thu hẹp kết quả.</p>
              )}

              {matchedExtras.length > 0 && (
                <div style={{ marginTop: 16 }}>
                  <div className="eyebrow" style={{ marginBottom: 8 }}>
                    KẾT QUẢ LIÊN QUAN TRONG CÁC PHÂN HỆ KHÁC
                  </div>
                  <ul className="search-result-list">
                    {matchedExtras.map((item, idx) => (
                      <li key={idx}>
                        <Link href={item.href} className="result-head-link">
                          [{item.module}] {item.label}
                        </Link>
                        {item.detail && <div className="result-member">{item.detail}</div>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </section>
      )}

      <WidgetsBar />

      <nav className="home-groups" aria-label="Nhóm ứng dụng chính">
        {APP_GROUPS.map((g) => (
          <a key={g.key} href={`#${g.key}`}>
            <span>{g.label}</span>
            <small>{g.badge}</small>
          </a>
        ))}
      </nav>

      {APP_GROUPS.map((group) => {
        const items = APP_CARDS.filter((c) => c.group === group.key);
        return (
          <section id={group.key} key={group.key} className="group-section">
            <div className="group-header">
              <div>
                <h2>{group.label}</h2>
                <p className="muted">{group.desc}</p>
              </div>
              <span className="pill">{group.badge}</span>
            </div>

            <div className="modulegrid-3d">
              {items.map((item) => {
                const count = item.countKey ? counts[item.countKey] : null;
                return (
                  <Link
                    key={item.key}
                    href={item.href}
                    className={`card-3d ${item.theme}`}
                  >
                    <span className="card-3d-bg" aria-hidden="true" />
                    <span className="card-3d-shine" aria-hidden="true" />
                    <div className="card-3d-top">
                      <span className="card-3d-icon">
                        <AppIcon name={item.icon} size={23} />
                      </span>
                      {count !== null && <span className="card-3d-count">{count} hồ sơ</span>}
                    </div>
                    <div className="card-3d-body">
                      <h3>{item.title}</h3>
                      <p>{item.subtitle}</p>
                    </div>
                    <div className="card-3d-foot">
                      <span>Mở ứng dụng →</span><span className="motion-card-version">3.1 UI</span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        );
      })}
    </CommandCenterMotion>
  );
}
