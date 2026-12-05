import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { modules, type Field, type ModuleKey } from "@/lib/modules";
import { currentUser } from "@/lib/auth";
import { saveRecord, deleteRecord } from "@/actions";
import { TableQuickFilter } from "@/app/components/TableQuickFilter";
import { FullscreenModuleShell } from "@/app/components/FullscreenModuleShell";
import { ExcelImportPanel } from "@/app/components/ExcelImportPanel";

const valid = Object.keys(modules) as ModuleKey[];

function display(v: unknown) {
  if (v === null || v === undefined || v === "") return "—";
  if (v instanceof Date) {
    return Number.isFinite(v.getTime()) ? v.toLocaleDateString("vi-VN", { timeZone: "UTC" }) : "—";
  }
  return String(v);
}

export default async function ModulePage({
  params,
  searchParams,
}: {
  params: Promise<{ module: string }>;
  searchParams: Promise<{ edit?: string | string[]; saved?: string; formError?: string }>;
}) {
  const user = await currentUser();
  if (!user) redirect("/login");
  const { module } = await params;
  if (!valid.includes(module as ModuleKey)) notFound();

  const key = module as ModuleKey;
  const cfg = modules[key];
  const canEdit = ["ADMIN", "EDITOR"].includes(user.role);
  const { edit, saved, formError } = await searchParams;
  const model = (prisma as any)[cfg.model];
  const [rows, editing] = await Promise.all([
    model.findMany({ orderBy: [{ updatedAt: "desc" }, { id: "asc" }], take: 200 }),
    canEdit && typeof edit === "string" && edit ? model.findUnique({ where: { id: edit } }) : null,
  ]);

  return (
    <FullscreenModuleShell eyebrow="PHÂN HỆ QUẢN LÝ" title={cfg.title}>
      <p className="muted">{cfg.description}</p>

      <div className="card section" id="record-form">
        <div className="sectionhead">
          <h2>{editing ? "Sửa hồ sơ" : "Thêm hồ sơ mới"}</h2>
          <span className="pill">{rows.length} bản ghi gần nhất</span>
        </div>
        {canEdit ? (
          <>
            {saved === "1" && (
              <div role="status" className="status-box ok" style={{ marginBottom: 12 }}>
                Đã lưu hồ sơ thành công và ghi nhận nhật ký hệ thống.
              </div>
            )}
            {typeof formError === "string" && formError && (
              <div role="alert" className="status-box err" style={{ marginBottom: 12 }}>
                {formError}
              </div>
            )}
            {edit && !editing && <p role="status">Không tìm thấy hồ sơ cần sửa.</p>}
            <form action={saveRecord.bind(null, key)} className="recordform" key={editing?.id ?? "new"}>
              {editing && <input type="hidden" name="id" value={editing.id} />}
              {cfg.fields.map((field) => (
                <RecordField key={field.key} field={field} value={editing?.[field.key]} />
              ))}
              <div className="toolbar-row" style={{ alignSelf: "end" }}>
                <button className="btn" type="submit">
                  Lưu hồ sơ
                </button>
                {editing && (
                  <Link className="btn secondary" href={`/dashboard/${key}#record-form`}>
                    Hủy sửa
                  </Link>
                )}
              </div>
            </form>
            <ExcelImportPanel moduleKey={key} />
          </>
        ) : (
          <p className="muted">Tài khoản chỉ xem. Liên hệ quản trị viên để được cấp quyền chỉnh sửa.</p>
        )}
      </div>

      <div className="card section">
        <div className="sectionhead">
          <h2>Danh sách hồ sơ</h2>
          <div className="toolbar-row">
            <a className="btn secondary" href={`/dashboard/${key}/export?format=xlsx`}>
              Xuất Excel
            </a>
            <a className="btn secondary" href={`/dashboard/${key}/export`}>
              Xuất CSV
            </a>
          </div>
        </div>

        {rows.length > 0 && <TableQuickFilter tableId="module-table" />}

        <div className="tablewrap">
          <table className="table" id="module-table">
            <thead>
              <tr>
                {cfg.fields.map((f) => (
                  <th key={f.key}>{f.label}</th>
                ))}
                {canEdit && <th>Thao tác</th>}
              </tr>
            </thead>
            <tbody>
              {rows.length ? (
                rows.map((row: any) => (
                  <tr key={row.id} data-row="1">
                    {cfg.fields.map((f) => (
                      <td key={f.key}>
                        {key === "households" && f.key === "headName" ? (
                          <Link href={`/dashboard/households/${row.id}`} className="result-head-link">
                            {display(row[f.key])}
                          </Link>
                        ) : (
                          display(row[f.key])
                        )}
                      </td>
                    ))}
                    {canEdit && (
                      <td>
                        <div className="toolbar-row">
                          <Link
                            className="btn secondary"
                            href={`/dashboard/${key}?edit=${encodeURIComponent(row.id)}#record-form`}
                          >
                            Sửa
                          </Link>
                          {key !== "households" && (
                            <form action={deleteRecord.bind(null, key)}>
                              <input type="hidden" name="id" value={row.id} />
                              <button className="btn danger" type="submit">
                                Xóa
                              </button>
                            </form>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={cfg.fields.length + (canEdit ? 1 : 0)} className="muted">
                    Chưa có dữ liệu. Chỉ nhập hồ sơ khi đã xác minh nguồn thông tin.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <section className="card section">
        <div className="sectionhead">
          <h2>Xuất Word</h2>
          <a className="btn secondary" href={`/dashboard/${key}/word`}>
            Tải báo cáo số lượng
          </a>
        </div>
        {rows.length > 0 && (
          <details>
            <summary style={{ cursor: "pointer", fontWeight: 600 }}>
              Chọn hồ sơ và trường thông tin để xuất file Word (.docx)
            </summary>
            <form action={`/dashboard/${key}/word`} style={{ marginTop: 12, display: "grid", gap: 12 }}>
              <label className="field">
                Hồ sơ
                <select name="id" required>
                  {rows.map((row: any) => (
                    <option key={row.id} value={row.id}>
                      {row.fullName ||
                        row.headName ||
                        row.title ||
                        row.name ||
                        row.relatedName ||
                        row.parcelNo ||
                        row.id}
                    </option>
                  ))}
                </select>
              </label>
              <fieldset style={{ border: "1px solid var(--line)", borderRadius: 10, padding: 12 }}>
                <legend style={{ fontSize: 13, color: "var(--muted)" }}>
                  Thông tin đưa vào văn bản (đã ẩn số điện thoại)
                </legend>
                {cfg.fields
                  .filter((f) => f.key !== "phone")
                  .map((f) => (
                    <label key={f.key} style={{ display: "block", margin: "4px 0" }}>
                      <input type="checkbox" name="field" value={f.key} /> {f.label}
                    </label>
                  ))}
              </fieldset>
              <button className="btn" style={{ width: "fit-content" }}>
                Tải hồ sơ Word
              </button>
            </form>
          </details>
        )}
      </section>

      <p className="footer">
        Hiển thị tối đa 200 hồ sơ cập nhật gần nhất. Mọi thao tác tạo/sửa/xóa được ghi nhật ký.
      </p>
    </FullscreenModuleShell>
  );
}

function RecordField({ field, value }: { field: Field; value: unknown }) {
  const defaultValue = value instanceof Date ? value.toISOString().slice(0, 10) : String(value ?? "");
  return (
    <label className="field">
      {field.label}
      {field.type === "textarea" ? (
        <textarea name={field.key} required={field.required} defaultValue={defaultValue} />
      ) : field.type === "select" ? (
        <select name={field.key} required={field.required} defaultValue={defaultValue}>
          <option value="">-- Chọn --</option>
          {field.options?.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      ) : (
        <input
          name={field.key}
          type={field.type === "number" || field.type === "date" ? field.type : "text"}
          step={field.key === "areaM2" ? "0.01" : undefined}
          required={field.required}
          defaultValue={defaultValue}
        />
      )}
    </label>
  );
}
