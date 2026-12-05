import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { normalizeSearch, searchHouseholds } from "@/lib/resident-search";
import { APP_CARDS, APP_GROUPS } from "@/app/lib/app-catalog";
import { WidgetsBar } from "@/app/components/WidgetsBar";
import { BentoInsights } from "@/app/components/BentoInsights";
import { CommandCenterMotion } from "@/app/components/CommandCenterMotion";
import { AppGroupsShowcase } from "@/app/components/AppGroupsShowcase";
import { AiOrb3D } from "@/app/components/AiOrb3D";
import { SmartGreeting } from "@/app/components/SmartGreeting";
import { SmartSuiteGrid } from "@/app/components/SmartSuiteGrid";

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
    residentCount,
    youthCount,
    landCount,
    socialCount,
    postCount,
    documentCount,
    auditCount,
  ] = await Promise.all([
    prisma.militaryRecord.count(),
    prisma.household.count(),
    prisma.resident.count(),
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
          <div className="floating-logo" translate="no">
            <img src="/hakhe-icon.svg" alt="" width={34} height={34} aria-hidden="true" />
            <span>HÀ KHÊ AI 8.0 · SMART DIGITAL ECOSYSTEM</span>
          </div>
          <span className="hero-live-pill num-tabular">
            Hà Khê · Bắc Đồng Quan · {householdCount} hộ · {militaryCount + youthCount + landCount + documentCount} hồ sơ
          </span>
        </div>
        <div className="hero-center-stage">
          <AiOrb3D />
          <div className="hero-title-block">
            <h1>Hệ sinh thái quản lý thôn Hà Khê</h1>
            <SmartGreeting />
          </div>
        </div>

        <form role="search" action="/dashboard" className="hero-search-form">
          <label htmlFor="home-query">Tra cứu thông minh &amp; quan hệ gia đình</label>
          <div className="hero-search-row">
            <input
              id="home-query"
              name="q"
              type="search"
              autoComplete="off"
              defaultValue={query}
              maxLength={100}
              placeholder="Tên, mã hộ, SĐT, dd/mm/yyyy hoặc quan hệ…"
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

        <div className="hero-pillars" aria-label="5 trụ cột hệ sinh thái Hà Khê AI 8.0">
          <div className="hero-pillar">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <rect x="3" y="4" width="18" height="16" rx="3" />
              <path d="M7 9h10M7 13h6" strokeLinecap="round" />
            </svg>
            <span>Quản lý Nghiệp vụ</span>
          </div>
          <div className="hero-pillar">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M4 19h16M7 15v-4M12 15V7M17 15v-6" strokeLinecap="round" />
            </svg>
            <span>Điều hành Thông minh</span>
          </div>
          <div className="hero-pillar">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <ellipse cx="12" cy="5" rx="8" ry="3" />
              <path d="M4 5v14c0 1.66 3.58 3 8 3s8-1.34 8-3V5M4 12c0 1.66 3.58 3 8 3s8-1.34 8-3" />
            </svg>
            <span>Dữ liệu Liên thông</span>
          </div>
          <div className="hero-pillar">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M12 3l2.2 5.2L19.5 10l-5.3 1.8L12 17l-2.2-5.2L4.5 10l5.3-1.8L12 3z" strokeLinejoin="round" />
            </svg>
            <span>AI Hỗ trợ</span>
          </div>
          <div className="hero-pillar">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <rect x="3" y="4" width="13" height="16" rx="2" />
              <rect x="16" y="9" width="5" height="11" rx="1.5" />
            </svg>
            <span>iPhone · iPad · PC</span>
          </div>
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

      <BentoInsights
        counts={{
          households: householdCount,
          residents: residentCount,
          military: militaryCount,
          youth: youthCount,
          land: landCount,
          documents: documentCount,
        }}
      />

      <AppGroupsShowcase groups={APP_GROUPS} cards={APP_CARDS} counts={counts} />

      <SmartSuiteGrid />
    </CommandCenterMotion>
  );
}
