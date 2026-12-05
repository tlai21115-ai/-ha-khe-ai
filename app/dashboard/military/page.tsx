import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { currentUser } from "@/lib/auth";
import { modules } from "@/lib/modules";
import { deleteRecord, quickAddMilitaryFromResident, saveRecord } from "@/actions";
import { FullscreenModuleShell } from "@/app/components/FullscreenModuleShell";
import { ExcelImportPanel } from "@/app/components/ExcelImportPanel";
import { TableQuickFilter } from "@/app/components/TableQuickFilter";

function normText(v: string | null | undefined): string {
  return String(v ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

export default async function SmartMilitaryPage({
  searchParams,
}: {
  searchParams: Promise<{
    edit?: string | string[];
    stage?: string | string[];
    saved?: string;
    formError?: string;
  }>;
}) {
  const user = await currentUser();
  if (!user) redirect("/login");

  const cfg = modules.military;
  const canEdit = ["ADMIN", "EDITOR"].includes(user.role);
  const { edit, stage, saved, formError } = await searchParams;
  const activeStage = typeof stage === "string" ? stage : "all";
  const currentYear = new Date().getUTCFullYear();

  const [rows, editing, residents] = await Promise.all([
    prisma.militaryRecord.findMany({
      include: {
        resident: {
          select: {
            id: true,
            fullName: true,
            householdId: true,
            household: { select: { headName: true, householdNo: true, area: true } },
          },
        },
      },
      orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
      take: 300,
    }),
    canEdit && typeof edit === "string" && edit
      ? prisma.militaryRecord.findUnique({ where: { id: edit } })
      : null,
    prisma.resident.findMany({
      select: {
        id: true,
        fullName: true,
        birthDate: true,
        gender: true,
        householdId: true,
        household: { select: { headName: true, householdNo: true, area: true } },
      },
      orderBy: [{ fullName: "asc" }],
      take: 500,
    }),
  ]);

  const linkedResidentIds = new Set(rows.map((r) => r.residentId).filter(Boolean) as string[]);
  const linkedNames = new Set(rows.map((r) => normText(r.fullName)));

  // Real resident suggestions (age 18..27, not explicitly female, not already in military records)
  const residentSuggestions = residents.filter((res) => {
    if (linkedResidentIds.has(res.id) || linkedNames.has(normText(res.fullName))) return false;
    const g = normText(res.gender);
    if (g === "nu" || g === "female") return false;
    if (!res.birthDate || !Number.isFinite(res.birthDate.getTime())) return false;
    const age = currentYear - res.birthDate.getUTCFullYear();
    return age >= 17 && age <= 27;
  });

  // Real KPI stats derived strictly from live database rows
  const inAgeCount = rows.filter((r) => {
    if (!r.birthYear) return false;
    const age = currentYear - r.birthYear;
    return age >= 18 && age <= 27;
  }).length;
  const screeningCount = rows.filter((r) =>
    /so tuyen|kham tuyen|du dieu kien|trung tuyen/.test(normText(`${r.category} ${r.status}`))
  ).length;
  const deferredCount = rows.filter((r) =>
    /tam hoan|mien|hoan/.test(normText(`${r.category} ${r.status}`))
  ).length;
  const militiaCount = rows.filter((r) =>
    /dan quan|du bi/.test(normText(`${r.category} ${r.status}`))
  ).length;
  const linkedCount = rows.filter((r) => Boolean(r.residentId)).length;

  const filteredRows = rows.filter((r) => {
    const hay = normText(`${r.category} ${r.status} ${r.notes}`);
    if (activeStage === "age") {
      return Boolean(r.birthYear && currentYear - r.birthYear >= 18 && currentYear - r.birthYear <= 27);
    }
    if (activeStage === "screening") return /so tuyen|kham tuyen|du dieu kien|trung tuyen/.test(hay);
    if (activeStage === "deferred") return /tam hoan|mien|hoan/.test(hay);
    if (activeStage === "militia") return /dan quan|du bi/.test(hay);
    if (activeStage === "linked") return Boolean(r.residentId);
    return true;
  });

  const stageTabs = [
    { key: "all", label: "Tất cả", count: rows.length },
    { key: "age", label: "Độ tuổi 18–27", count: inAgeCount },
    { key: "screening", label: "Sơ tuyển & Khám tuyển", count: screeningCount },
    { key: "deferred", label: "Tạm hoãn / Miễn", count: deferredCount },
    { key: "militia", label: "Dân quân / Dự bị", count: militiaCount },
    { key: "linked", label: "Đã liên thông hộ", count: linkedCount },
  ];

  const scheduleSteps = [
    { step: "1. Rà soát nguồn", desc: "Đối chiếu nam 17–27 tuổi từ Hộ gia đình", count: `${residentSuggestions.length} gợi ý mới` },
    { step: "2. Sơ tuyển thôn", desc: "Lập danh sách & gửi giấy mời sơ tuyển", count: `${inAgeCount} trong độ tuổi` },
    { step: "3. Khám tuyển", desc: "Theo dõi kết quả khám sức khỏe NVQS", count: `${screeningCount} đang theo dõi` },
    { step: "4. Tạm hoãn / DQTV", desc: "Lưu lý do tạm hoãn, miễn hoặc lực lượng DQTV", count: `${deferredCount + militiaCount} hồ sơ` },
    { step: "5. Báo cáo & Xuất file", desc: "Xuất Excel/Word báo cáo Ban CHQS xã", count: `${rows.length} tổng hồ sơ` },
  ];

  return (
    <FullscreenModuleShell eyebrow="SMART MILITARY 8.0 · QUẢN LÝ QUÂN SỰ" title="Quản lý Quân sự & Nguồn NVQS">
      <div className="status-box ok" style={{ marginBottom: 14 }}>
        <strong>Nguyên tắc nghiệp vụ Smart Military 8.0:</strong> Hệ thống &amp; Trợ lý AI chỉ hỗ trợ rà soát nguồn, liên thông hồ sơ hộ gia đình, thống kê và soạn thảo báo cáo —{" "}
        <strong>không tự kết luận điều kiện pháp lý hay tự quyết định kết quả tuyển quân.</strong>
      </div>

      {/* Live Military KPIs */}
      <section className="military-kpi-grid" aria-label="Thống kê nhanh nguồn nghĩa vụ quân sự">
        <article className="bento-card glass-panel">
          <small className="muted">Tổng hồ sơ quân sự</small>
          <strong className="mil-kpi-num num-tabular">{rows.length}</strong>
        </article>
        <article className="bento-card glass-panel">
          <small className="muted">Độ tuổi NVQS (18–27)</small>
          <strong className="mil-kpi-num num-tabular">{inAgeCount}</strong>
        </article>
        <article className="bento-card glass-panel">
          <small className="muted">Sơ tuyển / Khám tuyển</small>
          <strong className="mil-kpi-num num-tabular">{screeningCount}</strong>
        </article>
        <article className="bento-card glass-panel">
          <small className="muted">Tạm hoãn / Miễn</small>
          <strong className="mil-kpi-num num-tabular">{deferredCount}</strong>
        </article>
        <article className="bento-card glass-panel">
          <small className="muted">Liên thông Hộ dân</small>
          <strong className="mil-kpi-num num-tabular">{linkedCount}</strong>
        </article>
      </section>

      {/* Lịch công tác tuyển quân & Liên thông nhanh */}
      <section className="card section">
        <div className="sectionhead">
          <h2>Lịch công tác &amp; Quy trình nghiệp vụ tuyển quân</h2>
          <div className="toolbar-row">
            <Link className="btn secondary" href="/dashboard/assistant">
              Trợ lý AI soạn báo cáo NVQS
            </Link>
            <Link className="btn secondary" href="/dashboard/households">
              Mở Hộ gia đình
            </Link>
          </div>
        </div>
        <div className="mil-schedule-grid">
          {scheduleSteps.map((s) => (
            <div key={s.step} className="mil-schedule-card">
              <strong>{s.step}</strong>
              <p className="muted">{s.desc}</p>
              <span className="widget-chip num-tabular">{s.count}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Gợi ý liên thông nguồn NVQS từ dữ liệu Hộ gia đình hiện có */}
      {canEdit && (
        <section className="card section">
          <div className="sectionhead">
            <h2>Liên thông nguồn từ dữ liệu Dân cư &amp; Hộ gia đình</h2>
            <span className="pill num-tabular">{residentSuggestions.length} công dân 17–27 tuổi chưa có hồ sơ quân sự</span>
          </div>
          {residentSuggestions.length > 0 ? (
            <details>
              <summary style={{ cursor: "pointer", fontWeight: 700 }}>
                Xem danh sách gợi ý từ Hộ gia đình để cán bộ đối chiếu &amp; đưa vào nguồn
              </summary>
              <ul className="search-result-list" style={{ marginTop: 10 }}>
                {residentSuggestions.slice(0, 30).map((res) => {
                  const birthYear = res.birthDate ? res.birthDate.getUTCFullYear() : "—";
                  return (
                    <li key={res.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                      <div>
                        <strong>{res.fullName}</strong> (SN {birthYear})
                        <div className="result-member">
                          Hộ chủ hộ{" "}
                          <Link href={`/dashboard/households/${res.householdId}`} className="result-head-link">
                            {res.household.headName}
                          </Link>
                          {res.household.householdNo ? ` (${res.household.householdNo})` : ""}
                          {res.household.area ? ` · ${res.household.area}` : ""}
                        </div>
                      </div>
                      <form action={quickAddMilitaryFromResident}>
                        <input type="hidden" name="residentId" value={res.id} />
                        <button type="submit" className="btn secondary">
                          + Đưa vào nguồn rà soát
                        </button>
                      </form>
                    </li>
                  );
                })}
              </ul>
            </details>
          ) : (
            <p className="muted" style={{ margin: 0 }}>
              Tất cả công dân độ tuổi 17–27 hiện có trong Hộ gia đình đã được liên thông hoặc chưa có ngày sinh phù hợp để gợi ý.
            </p>
          )}
        </section>
      )}

      {/* Thêm / Sửa hồ sơ + Nhập đa nguồn 8.0 */}
      <div className="card section" id="record-form">
        <div className="sectionhead">
          <h2>{editing ? "Sửa hồ sơ quân sự" : "Thêm hồ sơ quân sự mới"}</h2>
          <span className="pill num-tabular">{rows.length} bản ghi</span>
        </div>
        {canEdit ? (
          <>
            {saved === "1" && (
              <div role="status" className="status-box ok" style={{ marginBottom: 12 }}>
                Đã lưu hồ sơ quân sự thành công và ghi nhật ký hệ thống.
              </div>
            )}
            {typeof formError === "string" && formError && (
              <div role="alert" className="status-box err" style={{ marginBottom: 12 }}>
                {formError}
              </div>
            )}
            {edit && !editing && <p role="status">Không tìm thấy hồ sơ cần sửa.</p>}
            <form action={saveRecord.bind(null, "military")} className="recordform" key={editing?.id ?? "new"}>
              {editing && <input type="hidden" name="id" value={editing.id} />}
              {cfg.fields.map((field) => {
                const value = editing?.[field.key as keyof typeof editing];
                const defaultValue = value instanceof Date && Number.isFinite(value.getTime())
                  ? value.toISOString().slice(0, 10)
                  : String(value ?? "");
                return (
                  <label key={field.key} className="field">
                    {field.label}
                    {field.type === "textarea" ? (
                      <textarea name={field.key} required={field.required} defaultValue={defaultValue} />
                    ) : (
                      <input
                        name={field.key}
                        type={field.type === "number" ? "number" : "text"}
                        required={field.required}
                        defaultValue={defaultValue}
                        list={
                          field.key === "category"
                            ? "mil-category-hints"
                            : field.key === "status"
                              ? "mil-status-hints"
                              : undefined
                        }
                      />
                    )}
                  </label>
                );
              })}

              <label className="field">
                Liên kết nhân khẩu / Hộ gia đình (tùy chọn)
                <select name="residentId" defaultValue={editing?.residentId ?? ""}>
                  <option value="">— Chưa liên kết hộ gia đình —</option>
                  {residents.map((res) => (
                    <option key={res.id} value={res.id}>
                      {res.fullName}
                      {res.birthDate ? ` (${res.birthDate.getUTCFullYear()})` : ""} — Hộ {res.household.headName}
                    </option>
                  ))}
                </select>
              </label>

              <datalist id="mil-category-hints">
                <option value="Nguồn tuyển quân" />
                <option value="Sơ tuyển NVQS" />
                <option value="Khám tuyển NVQS" />
                <option value="Tạm hoãn NVQS" />
                <option value="Dân quân tự vệ" />
                <option value="Quân nhân dự bị" />
              </datalist>
              <datalist id="mil-status-hints">
                <option value="Chờ rà soát nghiệp vụ" />
                <option value="Đã sơ tuyển" />
                <option value="Đã khám tuyển" />
                <option value="Đủ điều kiện sức khỏe" />
                <option value="Tạm hoãn (học tập)" />
                <option value="Tạm hoãn (sức khỏe / gia cảnh)" />
                <option value="Đã nhập ngũ" />
                <option value="Xuất ngũ / Dự bị" />
              </datalist>

              <div className="toolbar-row" style={{ alignSelf: "end" }}>
                <button className="btn" type="submit">
                  Lưu hồ sơ
                </button>
                {editing && (
                  <Link className="btn secondary" href="/dashboard/military#record-form">
                    Hủy sửa
                  </Link>
                )}
              </div>
            </form>
            <ExcelImportPanel moduleKey="military" />
          </>
        ) : (
          <p className="muted">Tài khoản chỉ xem. Liên hệ quản trị viên để được cấp quyền chỉnh sửa.</p>
        )}
      </div>

      {/* Bộ lọc theo giai đoạn & Bảng danh sách */}
      <div className="card section">
        <div className="sectionhead">
          <h2>Danh sách hồ sơ quân sự</h2>
          <div className="toolbar-row">
            <a className="btn secondary" href="/dashboard/military/export?format=xlsx">
              Xuất Excel
            </a>
            <a className="btn secondary" href="/dashboard/military/export">
              Xuất CSV
            </a>
            <a className="btn secondary" href="/dashboard/military/word">
              Báo cáo Word
            </a>
          </div>
        </div>

        <nav className="chip-row" aria-label="Lọc hồ sơ quân sự theo diện">
          {stageTabs.map((t) => (
            <Link
              key={t.key}
              href={t.key === "all" ? "/dashboard/military" : `/dashboard/military?stage=${t.key}`}
              className={`chip-btn ${activeStage === t.key ? "is-active-chip" : ""}`}
            >
              {t.label} ({t.count})
            </Link>
          ))}
        </nav>

        {filteredRows.length > 0 && <TableQuickFilter tableId="military-table" />}

        <div className="tablewrap">
          <table className="table" id="military-table">
            <thead>
              <tr>
                <th>Họ và tên</th>
                <th>Năm sinh</th>
                <th>Diện quản lý</th>
                <th>Tình trạng / kết quả</th>
                <th>Năm tuyển</th>
                <th>Liên thông Hộ gia đình</th>
                <th>Địa chỉ / SĐT</th>
                {canEdit && <th>Thao tác</th>}
              </tr>
            </thead>
            <tbody>
              {filteredRows.length ? (
                filteredRows.map((row) => (
                  <tr key={row.id} data-row="1">
                    <td>
                      <strong>{row.fullName}</strong>
                      {row.notes && <div className="muted" style={{ fontSize: 12 }}>{row.notes}</div>}
                    </td>
                    <td className="num-tabular">{row.birthYear ?? "—"}</td>
                    <td>{row.category || "—"}</td>
                    <td>{row.status || "—"}</td>
                    <td className="num-tabular">{row.reviewYear ?? "—"}</td>
                    <td>
                      {row.resident ? (
                        <Link
                          href={`/dashboard/households/${row.resident.householdId}`}
                          className="result-head-link"
                        >
                          Hộ {row.resident.household.headName}
                          {row.resident.household.householdNo ? ` (${row.resident.household.householdNo})` : ""}
                        </Link>
                      ) : (
                        <span className="muted">Chưa liên kết</span>
                      )}
                    </td>
                    <td>
                      <div>{row.address || "—"}</div>
                      {row.phone && <div className="muted num-tabular" style={{ fontSize: 12 }}>{row.phone}</div>}
                    </td>
                    {canEdit && (
                      <td>
                        <div className="toolbar-row">
                          <Link
                            className="btn secondary"
                            href={`/dashboard/military?edit=${encodeURIComponent(row.id)}#record-form`}
                          >
                            Sửa
                          </Link>
                          <form action={deleteRecord.bind(null, "military")}>
                            <input type="hidden" name="id" value={row.id} />
                            <button className="btn danger" type="submit">
                              Xóa
                            </button>
                          </form>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={canEdit ? 8 : 7} className="muted">
                    Chưa có hồ sơ phù hợp bộ lọc này.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <p className="footer">
        Smart Military 8.0 · Hiển thị tối đa 300 hồ sơ gần nhất. Mọi thao tác tạo/sửa/xóa/liên thông đều được ghi Nhật ký.
      </p>
    </FullscreenModuleShell>
  );
}
