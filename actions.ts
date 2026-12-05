"use server";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { logout, requireEditor } from "@/lib/auth";
import { modules, type Field, type ModuleKey } from "@/lib/modules";
import {
  parseClipboardImport,
  parseMultiSourceImport,
  parseRowsMatrix,
} from "@/exports/multi-source-import";

const allowed = Object.keys(modules) as ModuleKey[];

function parse(field: Field, raw: FormDataEntryValue | null) {
  const v = String(raw ?? "").trim();
  if (!v) return null;
  if (field.type === "number") {
    const normalized = v.replace(/\s+/g, "").replace(",", ".");
    const n = Number(normalized);
    if (!Number.isFinite(n)) throw new Error(`Giá trị "${field.label}" không phải số hợp lệ`);
    return n;
  }
  if (field.type === "date") {
    const vn = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(v);
    const d = vn
      ? new Date(Date.UTC(Number(vn[3]), Number(vn[2]) - 1, Number(vn[1])))
      : new Date(v);
    if (Number.isNaN(d.getTime())) throw new Error(`Ngày "${field.label}" không hợp lệ (dùng yyyy-mm-dd hoặc dd/mm/yyyy)`);
    return d;
  }
  return v;
}

export async function saveRecord(key: string, formData: FormData) {
  const user = await requireEditor();
  if (!allowed.includes(key as ModuleKey)) throw new Error("Phân hệ không hợp lệ");
  const cfg = modules[key as ModuleKey];
  const id = String(formData.get("id") || "");
  const data: Record<string, unknown> = {};
  try {
    for (const f of cfg.fields) {
      const value = parse(f, formData.get(f.key));
      if (f.required && value === null) throw new Error(`Vui lòng nhập ${f.label}`);
      if (value === null && cfg.model === "socialPost" && f.key === "status") {
        data.status = "DRAFT";
        continue;
      }
      data[f.key] = value;
    }
    if (cfg.model === "militaryRecord") {
      const residentId = String(formData.get("residentId") ?? "").trim();
      data.residentId = residentId || null;
    }
    await prisma.$transaction(async (tx) => {
      const model = (tx as any)[cfg.model];
      let record;
      if (id) {
        record = await model.update({ where: { id }, data });
      } else {
        record = await model.create({ data });
      }
      await tx.auditLog.create({
        data: {
          userId: user.id,
          action: id ? "UPDATE" : "CREATE",
          entity: cfg.model,
          entityId: record.id,
        },
      });
    });
  } catch (err) {
    const code =
      err && typeof err === "object" && "code" in err ? String((err as { code?: unknown }).code) : "";
    let msg = err instanceof Error ? err.message : "Không thể lưu hồ sơ.";
    if (code === "P2002") {
      msg = "Mã hồ sơ / mã hộ này đã tồn tại trong hệ thống. Hãy kiểm tra lại để tránh trùng lặp.";
    }
    redirect(`/dashboard/${key}?formError=${encodeURIComponent(msg.slice(0, 180))}#record-form`);
  }
  revalidatePath(`/dashboard/${key}`);
  if (key === "households") revalidatePath("/dashboard/households");
  if (key === "military") revalidatePath("/dashboard/military");
  revalidatePath("/dashboard");
  redirect(`/dashboard/${key}?saved=1#record-form`);
}

export async function deleteRecord(key: string, formData: FormData) {
  const user = await requireEditor();
  if (!allowed.includes(key as ModuleKey)) throw new Error("Phân hệ không hợp lệ");
  const cfg = modules[key as ModuleKey];
  const id = String(formData.get("id") || "");
  if (!id) throw new Error("Thiếu mã hồ sơ");
  await prisma.$transaction(async (tx) => {
    if (cfg.model === "household") {
      throw new Error("Chưa hỗ trợ xóa hộ gia đình an toàn. Hãy lưu trữ hồ sơ thay vì xóa.");
    }
    await (tx as any)[cfg.model].delete({ where: { id } });
    await tx.auditLog.create({
      data: { userId: user.id, action: "DELETE", entity: cfg.model, entityId: id },
    });
  });
  revalidatePath(`/dashboard/${key}`);
  if (key === "military") revalidatePath("/dashboard/military");
  revalidatePath("/dashboard");
}

export async function quickAddMilitaryFromResident(formData: FormData) {
  const user = await requireEditor();
  const residentId = String(formData.get("residentId") ?? "").trim();
  if (!residentId) throw new Error("Thiếu mã nhân khẩu.");
  const resident = await prisma.resident.findUnique({
    where: { id: residentId },
    include: { household: { select: { address: true, area: true, phone: true } } },
  });
  if (!resident) throw new Error("Không tìm thấy nhân khẩu.");

  const existing = await prisma.militaryRecord.findFirst({
    where: { residentId: resident.id },
    select: { id: true },
  });
  if (!existing) {
    const birthYear =
      resident.birthDate && Number.isFinite(resident.birthDate.getTime())
        ? resident.birthDate.getUTCFullYear()
        : null;
    const address = [resident.household.address, resident.household.area].filter(Boolean).join(", ") || null;
    const reviewYear = new Date().getUTCFullYear() + 1;

    await prisma.$transaction(async (tx) => {
      const created = await tx.militaryRecord.create({
        data: {
          residentId: resident.id,
          fullName: resident.fullName,
          birthYear,
          address,
          phone: resident.household.phone ?? null,
          category: "Nguồn tuyển quân (liên thông hộ dân)",
          status: "Chờ rà soát nghiệp vụ",
          reviewYear,
          notes: "Liên thông từ danh sách nhân khẩu; cán bộ tự kiểm tra và cập nhật tình trạng pháp lý.",
        },
      });
      await tx.auditLog.create({
        data: {
          userId: user.id,
          action: "LINK_MILITARY_RESIDENT",
          entity: "militaryRecord",
          entityId: created.id,
        },
      });
    });
  }

  revalidatePath("/dashboard/military");
  revalidatePath("/dashboard");
}

export async function signOut() {
  await logout();
  redirect("/login");
}

export type ExcelImportResult = {
  ok: boolean;
  mode: "preview" | "import" | "undo";
  message: string;
  validCount?: number;
  importedCount?: number;
  duplicateCount?: number;
  matchedHeaders?: string[];
  duplicateDetails?: string[];
  previewRows?: Record<string, string>[];
  previewFields?: { key: string; label: string }[];
  undoToken?: string;
  undoCount?: number;
  errors?: string[];
};

const MAX_IMPORT_FILES = 5;
const MAX_IMPORT_FILE_BYTES = 4 * 1024 * 1024;
const MAX_IMPORT_TOTAL_BYTES = 4 * 1024 * 1024;

type UndoPayload = {
  entity: string;
  moduleKey?: string;
  householdId?: string;
  ids: string[];
  exp: number;
};

function undoSecret(): string {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 16) {
    throw new Error("Thiếu cấu hình AUTH_SECRET để ký mã hoàn tác.");
  }
  return s;
}

function signUndoToken(payload: UndoPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = createHmac("sha256", undoSecret())
    .update("hakhe-undo-v1:" + encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

function verifyUndoToken(token: string): UndoPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expected = createHmac("sha256", undoSecret())
    .update("hakhe-undo-v1:" + encoded)
    .digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as UndoPayload;
    if (!parsed || !Array.isArray(parsed.ids) || parsed.ids.length === 0) return null;
    if (typeof parsed.exp !== "number" || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function serializePreviewRow(record: Record<string, unknown>, fields: readonly Field[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const field of fields) {
    const val = record[field.key];
    if (val == null) out[field.key] = "";
    else if (val instanceof Date && Number.isFinite(val.getTime())) out[field.key] = val.toISOString().slice(0, 10);
    else out[field.key] = String(val);
  }
  return out;
}

function normKeyPart(value: unknown): string {
  if (value instanceof Date && Number.isFinite(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function moduleRecordBusinessKeys(modelName: string, record: Record<string, unknown>): string[] {
  switch (modelName) {
    case "household": {
      const keys: string[] = [];
      const no = normKeyPart(record.householdNo);
      if (no) keys.push(`no:${no}`);
      keys.push(
        `hh:${normKeyPart(record.headName)}|${normKeyPart(record.address)}|${normKeyPart(record.area)}|${normKeyPart(record.phone)}`
      );
      return keys;
    }
    case "militaryRecord":
      return [`mil:${normKeyPart(record.fullName)}|${normKeyPart(record.birthYear)}`];
    case "youthMember":
      return [`yth:${normKeyPart(record.fullName)}|${normKeyPart(record.birthYear)}`];
    case "landRecord":
      return [
        `land:${normKeyPart(record.mapSheetNo)}|${normKeyPart(record.parcelNo)}|${normKeyPart(record.relatedName)}`,
      ];
    case "socialAccount":
      return [`soc:${normKeyPart(record.platform)}|${normKeyPart(record.name)}`];
    case "socialPost":
      return [
        `post:${normKeyPart(record.platform)}|${normKeyPart(record.title)}|${normKeyPart(record.plannedAt)}`,
      ];
    case "documentRecord": {
      const keys: string[] = [];
      const code = normKeyPart(record.code);
      if (code) keys.push(`code:${code}`);
      keys.push(`doc:${normKeyPart(record.title)}|${normKeyPart(record.issuedAt)}`);
      return keys;
    }
    default:
      return [recordFingerprint(record)];
  }
}

function describeRecordLabel(modelName: string, record: Record<string, unknown>): string {
  if (modelName === "household") {
    const no = record.householdNo ? ` (${record.householdNo})` : "";
    return `Chủ hộ ${String(record.headName ?? "—")}${no}`;
  }
  if (modelName === "militaryRecord" || modelName === "youthMember") {
    const by = record.birthYear ? ` (${record.birthYear})` : "";
    return `${String(record.fullName ?? "—")}${by}`;
  }
  if (modelName === "landRecord") {
    return `Tờ ${String(record.mapSheetNo ?? "—")} · Thửa ${String(record.parcelNo ?? "—")}${record.relatedName ? ` (${record.relatedName})` : ""}`;
  }
  if (modelName === "socialAccount") {
    return `${String(record.platform ?? "")} · ${String(record.name ?? "—")}`;
  }
  if (modelName === "socialPost") {
    return `${String(record.title ?? "—")}`;
  }
  if (modelName === "documentRecord") {
    const code = record.code ? `[${record.code}] ` : "";
    return `${code}${String(record.title ?? "—")}`;
  }
  return String(record.fullName ?? record.headName ?? record.title ?? "Bản ghi");
}

function recordFingerprint(record: Record<string, unknown>) {
  return JSON.stringify(
    Object.entries(record)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, value]) => [key, value instanceof Date ? value.toISOString() : value])
  );
}

export async function undoImportBatchAction(undoToken: string): Promise<ExcelImportResult> {
  try {
    const user = await requireEditor();
    const payload = verifyUndoToken(undoToken);
    if (!payload) {
      return {
        ok: false,
        mode: "undo",
        message: "Mã hoàn tác đã hết hạn (quá 30 phút) hoặc không hợp lệ.",
      };
    }

    let removed = 0;
    await prisma.$transaction(async (tx) => {
      if (payload.entity === "household") {
        // Only undo freshly imported empty households (never touch households that already have members)
        const res = await tx.household.deleteMany({
          where: { id: { in: payload.ids }, members: { none: {} } },
        });
        removed = res.count;
      } else if (payload.entity === "resident") {
        const res = await tx.resident.deleteMany({
          where: {
            id: { in: payload.ids },
            ...(payload.householdId ? { householdId: payload.householdId } : {}),
          },
        });
        removed = res.count;
      } else {
        const allowedModels = new Set([
          "militaryRecord",
          "youthMember",
          "landRecord",
          "socialAccount",
          "socialPost",
          "documentRecord",
        ]);
        if (!allowedModels.has(payload.entity)) {
          throw new Error("Phân hệ hoàn tác không hợp lệ.");
        }
        const res = await (tx as any)[payload.entity].deleteMany({
          where: { id: { in: payload.ids } },
        });
        removed = res.count;
      }

      await tx.auditLog.create({
        data: {
          userId: user.id,
          action: "UNDO_IMPORT",
          entity: payload.entity,
          entityId: `removed:${removed}`,
        },
      });
    });

    if (payload.moduleKey) revalidatePath(`/dashboard/${payload.moduleKey}`);
    if (payload.householdId) revalidatePath(`/dashboard/households/${payload.householdId}`);
    revalidatePath("/dashboard/households");
    revalidatePath("/dashboard/military");
    revalidatePath("/dashboard");

    return {
      ok: true,
      mode: "undo",
      message: `Đã hoàn tác an toàn ${removed} bản ghi vừa nhập. Dữ liệu cũ trước đó được giữ nguyên 100%.`,
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Không thể hoàn tác.";
    return { ok: false, mode: "undo", message: `Lỗi hoàn tác: ${msg}` };
  }
}

export async function importExcelAction(
  key: string,
  _prev: ExcelImportResult | null,
  formData: FormData
): Promise<ExcelImportResult> {
  const mode = formData.get("mode") === "import" ? "import" : "preview";
  try {
    const user = await requireEditor();
    if (!allowed.includes(key as ModuleKey)) {
      return { ok: false, mode, message: "Phân hệ không hợp lệ." };
    }
    if (mode === "import" && formData.get("confirmed") !== "1") {
      return {
        ok: false,
        mode,
        message: "Vui lòng kiểm tra dữ liệu và đánh dấu xác nhận trước khi lưu vào hệ thống.",
      };
    }

    const cfg = modules[key as ModuleKey];
    const editedRowsRaw = String(formData.get("editedRowsJson") ?? "").trim();
    const clipboardText = String(formData.get("clipboardText") ?? "").trim();
    const values = formData.getAll("excelFile");
    const files = values.filter((value): value is File => value instanceof File && value.size > 0);

    const records: Record<string, unknown>[] = [];
    const errors: string[] = [];
    const issueRows: Record<string, string>[] = [];
    const matchedHeaderSet = new Set<string>();
    let totalRows = 0;
    let sourceLabel = "";

    if (editedRowsRaw) {
      let editedArray: Record<string, unknown>[];
      try {
        editedArray = JSON.parse(editedRowsRaw);
        if (!Array.isArray(editedArray)) throw new Error("Dữ liệu chỉnh sửa không hợp lệ.");
      } catch {
        return { ok: false, mode, message: "Dữ liệu bảng xem trước không hợp lệ. Hãy kiểm tra lại tệp." };
      }
      if (editedArray.length === 0) {
        return { ok: false, mode, message: "Không còn dòng nào trong bảng xem trước để xử lý." };
      }
      const parsed = await parseRowsMatrix(editedArray, cfg.fields, cfg.model);
      totalRows = parsed.totalRows;
      records.push(...parsed.records);
      for (const h of parsed.matchedHeaders ?? []) matchedHeaderSet.add(h);
      errors.push(...parsed.errors);
      for (const issue of parsed.rowIssues ?? []) issueRows.push(issue.record);
      sourceLabel = "bảng nhập nhanh / chỉnh sửa trực tiếp";
    } else if (clipboardText) {
      const parsed = await parseClipboardImport(clipboardText, cfg.fields, cfg.model);
      totalRows = parsed.totalRows;
      records.push(...parsed.records);
      for (const h of parsed.matchedHeaders ?? []) matchedHeaderSet.add(h);
      errors.push(...parsed.errors);
      for (const issue of parsed.rowIssues ?? []) issueRows.push(issue.record);
      sourceLabel = "Clipboard / OCR cục bộ";
    } else {
      if (!files.length) {
        return { ok: false, mode, message: "Vui lòng chọn tệp dữ liệu, dán Clipboard hoặc bấm 'Nhập nhanh nhiều dòng'." };
      }
      if (files.length > MAX_IMPORT_FILES) {
        return { ok: false, mode, message: `Mỗi lượt chỉ chọn tối đa ${MAX_IMPORT_FILES} tệp.` };
      }
      if (files.some((file) => file.size > MAX_IMPORT_FILE_BYTES)) {
        return { ok: false, mode, message: "Mỗi tệp không được vượt quá 4 MB." };
      }
      if (files.reduce((sum, file) => sum + file.size, 0) > MAX_IMPORT_TOTAL_BYTES) {
        return { ok: false, mode, message: "Tổng dung lượng các tệp không được vượt quá 4 MB." };
      }
      for (const file of files) {
        const parsed = await parseMultiSourceImport(
          file.name,
          await file.arrayBuffer(),
          cfg.fields,
          cfg.model
        );
        totalRows += parsed.totalRows;
        records.push(...parsed.records);
        for (const h of parsed.matchedHeaders ?? []) matchedHeaderSet.add(h);
        errors.push(...parsed.errors.map((error) => `${file.name}: ${error}`));
        for (const issue of parsed.rowIssues ?? []) issueRows.push(issue.record);
        if (totalRows > 500) {
          errors.push("Tổng số dòng dữ liệu trong một lượt nhập không được vượt quá 500.");
          break;
        }
      }
      sourceLabel = `${files.length} tệp`;
    }

    const matchedHeaders = Array.from(matchedHeaderSet);
    const previewFields = cfg.fields.map((f) => ({ key: f.key, label: f.label }));

    if (errors.length > 0) {
      const editableCombined = [
        ...records.slice(0, 80).map((r) => serializePreviewRow(r, cfg.fields)),
        ...issueRows.slice(0, 20),
      ];
      return {
        ok: false,
        mode,
        validCount: records.length,
        matchedHeaders,
        previewFields: editableCombined.length > 0 ? previewFields : undefined,
        previewRows: editableCombined.length > 0 ? editableCombined : undefined,
        errors: errors.slice(0, 20),
        message: `Phát hiện ${errors.length} dòng lỗi (hợp lệ ${records.length}/${totalRows} dòng). Bạn có thể sửa trực tiếp ngay trên bảng bên dưới rồi nhấn 'Kiểm tra dữ liệu' lại; chưa có dữ liệu nào được lưu.`,
      };
    }
    if (records.length === 0) {
      return { ok: false, mode, matchedHeaders, message: "Không có dòng dữ liệu hợp lệ nào." };
    }

    const existingRows: Record<string, unknown>[] = await (prisma as any)[cfg.model].findMany({
      take: 5000,
    });
    const existingKeys = new Set<string>();
    for (const existing of existingRows) {
      for (const k of moduleRecordBusinessKeys(cfg.model, existing)) {
        existingKeys.add(k);
      }
    }

    const uniqueRecords: Record<string, unknown>[] = [];
    const seenInBatch = new Set<string>();
    const duplicateDetails: string[] = [];
    let existingDupCount = 0;
    let inFileDupCount = 0;

    for (const [idx, record] of records.entries()) {
      const bKeys = moduleRecordBusinessKeys(cfg.model, record);
      const fp = recordFingerprint(record);
      const label = describeRecordLabel(cfg.model, record);

      if (bKeys.some((k) => existingKeys.has(k))) {
        existingDupCount++;
        if (duplicateDetails.length < 15) {
          duplicateDetails.push(`Bản ghi #${idx + 1} (${label}): trùng với dữ liệu đã có trong hệ thống.`);
        }
        continue;
      }
      if (seenInBatch.has(fp) || bKeys.some((k) => seenInBatch.has(k))) {
        inFileDupCount++;
        if (duplicateDetails.length < 15) {
          duplicateDetails.push(`Bản ghi #${idx + 1} (${label}): trùng lặp ngay trong nguồn nhập.`);
        }
        continue;
      }
      seenInBatch.add(fp);
      for (const k of bKeys) seenInBatch.add(k);
      uniqueRecords.push(record);
    }

    const duplicateCount = existingDupCount + inFileDupCount;

    if (mode === "preview") {
      return {
        ok: true,
        mode: "preview",
        validCount: uniqueRecords.length,
        duplicateCount,
        matchedHeaders,
        duplicateDetails,
        previewFields,
        previewRows: uniqueRecords.slice(0, 100).map((r) => serializePreviewRow(r, cfg.fields)),
        message: `Đã kiểm tra từ ${sourceLabel}: ${uniqueRecords.length} bản ghi mới hợp lệ${duplicateCount ? `, phát hiện ${duplicateCount} bản ghi trùng (${existingDupCount} đã có trong hệ thống, ${inFileDupCount} trùng trong nguồn) sẽ bỏ qua` : ""}. Bạn có thể chỉnh sửa trực tiếp bên dưới trước khi xác nhận lưu.`,
      };
    }

    let importedCount = 0;
    const createdIds: string[] = [];
    if (uniqueRecords.length > 0) {
      const prepared = uniqueRecords.map((r) => {
        const id = randomUUID();
        createdIds.push(id);
        return { id, ...r };
      });
      await prisma.$transaction(async (tx) => {
        const model = (tx as any)[cfg.model];
        const res = await model.createMany({
          data: prepared,
          skipDuplicates: true,
        });
        importedCount = res?.count ?? prepared.length;
        await tx.auditLog.create({
          data: {
            userId: user.id,
            action: "IMPORT_MULTI_SOURCE",
            entity: cfg.model,
            entityId: `count:${importedCount}`,
          },
        });
      });
    }

    const undoToken =
      importedCount > 0
        ? signUndoToken({
            entity: cfg.model,
            moduleKey: key,
            ids: createdIds,
            exp: Date.now() + 30 * 60 * 1000,
          })
        : undefined;

    revalidatePath(`/dashboard/${key}`);
    if (key === "households") revalidatePath("/dashboard/households");
    if (key === "military") revalidatePath("/dashboard/military");
    revalidatePath("/dashboard");

    return {
      ok: true,
      mode: "import",
      importedCount,
      duplicateCount,
      matchedHeaders,
      duplicateDetails,
      undoToken,
      undoCount: importedCount,
      message: `Đã nhập ${importedCount} bản ghi mới từ ${sourceLabel} vào phân hệ "${cfg.title}"${duplicateCount ? `; đã bỏ qua ${duplicateCount} bản ghi trùng (bảo toàn dữ liệu cũ)` : ""}.`,
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Không thể đọc dữ liệu.";
    return { ok: false, mode, message: `Lỗi xử lý dữ liệu: ${msg}` };
  }
}

const householdMemberImportFields = [
  { key: "fullName", label: "Họ và tên", required: true },
  { key: "birthDate", label: "Ngày sinh", type: "date" },
  { key: "gender", label: "Giới tính" },
  { key: "relationship", label: "Quan hệ với chủ hộ" },
] satisfies readonly Field[];

function normalizePersonKey(value: unknown) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

function householdMemberKey(record: Record<string, unknown>) {
  const birthDate =
    record.birthDate instanceof Date && Number.isFinite(record.birthDate.getTime())
      ? record.birthDate.toISOString().slice(0, 10)
      : "";
  return [
    normalizePersonKey(record.fullName),
    birthDate,
    normalizePersonKey(record.gender),
    normalizePersonKey(record.relationship),
  ].join("|");
}

export async function importHouseholdMembersAction(
  householdId: string,
  _prev: ExcelImportResult | null,
  formData: FormData
): Promise<ExcelImportResult> {
  const mode = formData.get("mode") === "import" ? "import" : "preview";
  try {
    const user = await requireEditor();
    if (mode === "import" && formData.get("confirmed") !== "1") {
      return {
        ok: false,
        mode,
        message: "Vui lòng kiểm tra dữ liệu và đánh dấu xác nhận đúng hộ trước khi lưu thành viên.",
      };
    }
    const household = await prisma.household.findUnique({
      where: { id: householdId },
      select: { id: true, headName: true },
    });
    if (!household) {
      return { ok: false, mode, message: "Không tìm thấy hộ gia đình cần nhập." };
    }

    const editedRowsRaw = String(formData.get("editedRowsJson") ?? "").trim();
    const clipboardText = String(formData.get("clipboardText") ?? "").trim();
    const files = formData
      .getAll("excelFile")
      .filter((value): value is File => value instanceof File && value.size > 0);

    const records: Record<string, unknown>[] = [];
    const errors: string[] = [];
    const issueRows: Record<string, string>[] = [];
    const matchedHeaderSet = new Set<string>();
    let totalRows = 0;

    if (editedRowsRaw) {
      let editedArray: Record<string, unknown>[];
      try {
        editedArray = JSON.parse(editedRowsRaw);
        if (!Array.isArray(editedArray)) throw new Error("Dữ liệu chỉnh sửa không hợp lệ.");
      } catch {
        return { ok: false, mode, message: "Dữ liệu bảng thành viên không hợp lệ." };
      }
      const parsed = await parseRowsMatrix(editedArray, householdMemberImportFields, "resident");
      totalRows = parsed.totalRows;
      records.push(...parsed.records);
      for (const h of parsed.matchedHeaders ?? []) matchedHeaderSet.add(h);
      errors.push(...parsed.errors);
      for (const issue of parsed.rowIssues ?? []) issueRows.push(issue.record);
    } else if (clipboardText) {
      const parsed = await parseClipboardImport(clipboardText, householdMemberImportFields, "resident");
      totalRows = parsed.totalRows;
      records.push(...parsed.records);
      for (const h of parsed.matchedHeaders ?? []) matchedHeaderSet.add(h);
      errors.push(...parsed.errors);
      for (const issue of parsed.rowIssues ?? []) issueRows.push(issue.record);
    } else {
      if (!files.length) {
        return { ok: false, mode, message: "Vui lòng chọn tệp dữ liệu, dán Clipboard hoặc bấm 'Nhập nhanh nhiều dòng'." };
      }
      if (files.length > MAX_IMPORT_FILES) {
        return { ok: false, mode, message: `Mỗi lượt chỉ chọn tối đa ${MAX_IMPORT_FILES} tệp.` };
      }
      if (files.some((file) => file.size > MAX_IMPORT_FILE_BYTES)) {
        return { ok: false, mode, message: "Mỗi tệp không được vượt quá 4 MB." };
      }
      if (files.reduce((sum, file) => sum + file.size, 0) > MAX_IMPORT_TOTAL_BYTES) {
        return { ok: false, mode, message: "Tổng dung lượng các tệp không được vượt quá 4 MB." };
      }
      for (const file of files) {
        const parsed = await parseMultiSourceImport(
          file.name,
          await file.arrayBuffer(),
          householdMemberImportFields,
          "resident"
        );
        totalRows += parsed.totalRows;
        records.push(...parsed.records);
        for (const h of parsed.matchedHeaders ?? []) matchedHeaderSet.add(h);
        errors.push(...parsed.errors.map((error) => `${file.name}: ${error}`));
        for (const issue of parsed.rowIssues ?? []) issueRows.push(issue.record);
      }
    }

    const matchedHeaders = Array.from(matchedHeaderSet);
    const previewFields = householdMemberImportFields.map((f) => ({ key: f.key, label: f.label }));

    if (totalRows > 500) errors.push("Tổng số dòng dữ liệu trong một lượt nhập không được vượt quá 500.");
    for (const [index, record] of records.entries()) {
      const fullName = String(record.fullName ?? "");
      const relationship = String(record.relationship ?? "");
      if (fullName.length > 150) errors.push(`Bản ghi hợp lệ thứ ${index + 1}: họ tên vượt quá 150 ký tự.`);
      if (relationship.length > 100) errors.push(`Bản ghi hợp lệ thứ ${index + 1}: quan hệ vượt quá 100 ký tự.`);
      if (record.birthDate instanceof Date && record.birthDate > new Date()) {
        errors.push(`Bản ghi hợp lệ thứ ${index + 1}: ngày sinh không được ở tương lai.`);
      }
    }

    if (errors.length > 0) {
      const editableCombined = [
        ...records.slice(0, 80).map((r) => serializePreviewRow(r, householdMemberImportFields)),
        ...issueRows.slice(0, 20),
      ];
      return {
        ok: false,
        mode,
        validCount: records.length,
        matchedHeaders,
        previewFields: editableCombined.length > 0 ? previewFields : undefined,
        previewRows: editableCombined.length > 0 ? editableCombined : undefined,
        errors: errors.slice(0, 20),
        message: `Có ${errors.length} dòng lỗi (hợp lệ ${records.length}/${totalRows} dòng). Bạn có thể sửa trực tiếp trên bảng bên dưới rồi nhấn 'Kiểm tra dữ liệu' lại; chưa có dữ liệu nào được lưu.`,
      };
    }
    if (!records.length) {
      return { ok: false, mode, matchedHeaders, message: "Không có bản ghi thành viên hợp lệ nào." };
    }

    const existing = await prisma.resident.findMany({
      where: { householdId },
      select: { fullName: true, birthDate: true, gender: true, relationship: true },
    });
    const existingSet = new Set(existing.map((record) => householdMemberKey(record)));
    const batchSet = new Set<string>();
    const uniqueRecords: Record<string, unknown>[] = [];
    const duplicateDetails: string[] = [];
    let existingDup = 0;
    let inFileDup = 0;

    for (const [idx, record] of records.entries()) {
      const k = householdMemberKey(record);
      const name = String(record.fullName ?? "—");
      if (existingSet.has(k)) {
        existingDup++;
        if (duplicateDetails.length < 15) {
          duplicateDetails.push(`Thành viên #${idx + 1} (${name}): đã có trong hộ ${household.headName}.`);
        }
        continue;
      }
      if (batchSet.has(k)) {
        inFileDup++;
        if (duplicateDetails.length < 15) {
          duplicateDetails.push(`Thành viên #${idx + 1} (${name}): trùng lặp ngay trong nguồn tải lên.`);
        }
        continue;
      }
      batchSet.add(k);
      uniqueRecords.push(record);
    }
    const duplicateCount = existingDup + inFileDup;

    if (mode === "preview") {
      return {
        ok: true,
        mode,
        validCount: uniqueRecords.length,
        duplicateCount,
        matchedHeaders,
        duplicateDetails,
        previewFields,
        previewRows: uniqueRecords
          .slice(0, 100)
          .map((r) => serializePreviewRow(r, householdMemberImportFields)),
        message: `Hộ ${household.headName}: ${uniqueRecords.length} thành viên mới sẵn sàng nhập${duplicateCount ? `; phát hiện ${duplicateCount} bản ghi trùng (${existingDup} đã có trong hộ, ${inFileDup} trùng trong nguồn) sẽ bỏ qua` : ""}. Chưa lưu dữ liệu.`,
      };
    }

    const createdIds: string[] = [];
    if (uniqueRecords.length) {
      const prepared = uniqueRecords.map((record) => {
        const id = randomUUID();
        createdIds.push(id);
        return {
          id,
          householdId,
          fullName: String(record.fullName),
          birthDate: record.birthDate instanceof Date ? record.birthDate : null,
          gender: record.gender == null ? null : String(record.gender),
          relationship: record.relationship == null ? null : String(record.relationship),
        };
      });
      await prisma.$transaction(async (tx) => {
        const created = await tx.resident.createMany({ data: prepared });
        await tx.auditLog.create({
          data: {
            userId: user.id,
            action: "IMPORT_MULTI_SOURCE",
            entity: "resident",
            entityId: `household:${householdId};count:${created.count}`,
          },
        });
      });
    }

    const undoToken =
      createdIds.length > 0
        ? signUndoToken({
            entity: "resident",
            householdId,
            ids: createdIds,
            exp: Date.now() + 30 * 60 * 1000,
          })
        : undefined;

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/households");
    revalidatePath(`/dashboard/households/${householdId}`);
    return {
      ok: true,
      mode,
      importedCount: createdIds.length,
      duplicateCount,
      matchedHeaders,
      duplicateDetails,
      undoToken,
      undoCount: createdIds.length,
      message: `Đã nhập ${createdIds.length} thành viên mới vào hộ ${household.headName}${duplicateCount ? `; bỏ qua ${duplicateCount} bản ghi trùng` : ""}.`,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Không thể đọc dữ liệu.";
    return { ok: false, mode, message: `Lỗi nhập thành viên: ${message}` };
  }
}
