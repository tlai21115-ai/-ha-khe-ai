"use server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { logout, requireEditor } from "@/lib/auth";
import { modules, type Field, type ModuleKey } from "@/lib/modules";
import { parseMultiSourceImport } from "@/exports/multi-source-import";\nimport { parseMultiSourceImport } from "@/exports/multi-source-import";
const allowed = Object.keys(modules) as ModuleKey[];
function parse(field:any, raw:FormDataEntryValue|null){
 const v=String(raw??"").trim(); if(!v)return null;
 if(field.type==="number"){const n=Number(v);if(!Number.isFinite(n))throw new Error("Giá trị số không hợp lệ");return n}
 if(field.type==="date"){const d=new Date(v);if(Number.isNaN(d.getTime()))throw new Error("Ngày không hợp lệ");return d}
 return v;
}
export async function saveRecord(key:string,formData:FormData){
 const user=await requireEditor();if(!allowed.includes(key as ModuleKey))throw new Error("Phân hệ không hợp lệ");
 const cfg=modules[key as ModuleKey];const data:any={};
 for(const f of cfg.fields){const value=parse(f,formData.get(f.key));if(f.required&&value===null)throw new Error(`Vui lòng nhập ${f.label}`);if(value===null && cfg.model==="socialPost" && f.key==="status"){data.status="DRAFT";continue}data[f.key]=value}
 const id=String(formData.get("id")||"");
 await prisma.$transaction(async tx=>{
 const model=(tx as any)[cfg.model];
 let record;
 if(id){record=await model.update({where:{id},data})}
 else {record=await model.create({data})}
 await tx.auditLog.create({data:{userId:user.id,action:id?"UPDATE":"CREATE",entity:cfg.model,entityId:record.id}});
 });
 revalidatePath(`/dashboard/${key}`);revalidatePath("/dashboard");
 if(id)redirect(`/dashboard/${key}`);
}
export async function deleteRecord(key:string,formData:FormData){
 const user=await requireEditor();if(!allowed.includes(key as ModuleKey))throw new Error("Phân hệ không hợp lệ");
 const cfg=modules[key as ModuleKey];const id=String(formData.get("id")||"");if(!id)throw new Error("Thiếu mã hồ sơ");
 await prisma.$transaction(async tx=>{
 // Block destructive household deletion until a verified recovery flow exists.
 if(cfg.model==="household")throw new Error("Chưa hỗ trợ xóa hộ gia đình an toàn. Hãy lưu trữ hồ sơ thay vì xóa.");
 await (tx as any)[cfg.model].delete({where:{id}});
 await tx.auditLog.create({data:{userId:user.id,action:"DELETE",entity:cfg.model,entityId:id}});
 });
 revalidatePath(`/dashboard/${key}`);revalidatePath("/dashboard");
}

export async function signOut(){await logout();redirect("/login")}

export type ExcelImportResult = {
  ok: boolean;
  mode: "preview" | "import";
  message: string;
  validCount?: number;
  importedCount?: number;
  duplicateCount?: number;
  errors?: string[];
};

const MAX_IMPORT_FILES = 5;
const MAX_IMPORT_FILE_BYTES = 5 * 1024 * 1024;
const MAX_IMPORT_TOTAL_BYTES = 15 * 1024 * 1024;

function recordFingerprint(record: Record<string, unknown>) {
  return JSON.stringify(
    Object.entries(record)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, value]) => [key, value instanceof Date ? value.toISOString() : value])
  );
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
    const cfg = modules[key as ModuleKey];
    const values = formData.getAll("excelFile");
    const files = values.filter((value): value is File => value instanceof File && value.size > 0);
    if (!files.length) {
      return { ok: false, mode, message: "Vui lòng chọn ít nhất một tệp dữ liệu hợp lệ." };
    }
    if (files.length > MAX_IMPORT_FILES) {
      return { ok: false, mode, message: `Mỗi lượt chỉ chọn tối đa ${MAX_IMPORT_FILES} tệp.` };
    }
    if (files.some((file) => file.size > MAX_IMPORT_FILE_BYTES)) {
      return { ok: false, mode, message: "Mỗi tệp không được vượt quá 5 MB." };
    }
    if (files.reduce((sum, file) => sum + file.size, 0) > MAX_IMPORT_TOTAL_BYTES) {
      return { ok: false, mode, message: "Tổng dung lượng các tệp không được vượt quá 15 MB." };
    }

    const records: Record<string, unknown>[] = [];
    const errors: string[] = [];
    let totalRows = 0;

    for (const file of files) {
      const parsed = await parseMultiSourceImport(
        file.name,
        await file.arrayBuffer(),
        cfg.fields,
        cfg.model
      );
      totalRows += parsed.totalRows;
      records.push(...parsed.records);
      errors.push(...parsed.errors.map((error) => `${file.name}: ${error}`));
      if (totalRows > 500) {
        errors.push("Tổng số dòng dữ liệu trong một lượt nhập không được vượt quá 500.");
        break;
      }
    }

    if (errors.length > 0) {
      return {
        ok: false,
        mode,
        validCount: records.length,
        errors: errors.slice(0, 20),
        message: `Phát hiện ${errors.length} vấn đề (đọc được ${records.length}/${totalRows} dòng). Hãy sửa tệp rồi kiểm tra lại; chưa có dữ liệu nào được lưu.`,
      };
    }
    if (records.length === 0) {
      return { ok: false, mode, message: "Không có dòng dữ liệu hợp lệ trong các tệp đã chọn." };
    }

    const uniqueRecords: Record<string, unknown>[] = [];
    const seen = new Set<string>();
    for (const record of records) {
      const fingerprint = recordFingerprint(record);
      if (seen.has(fingerprint)) continue;
      seen.add(fingerprint);
      uniqueRecords.push(record);
    }
    const duplicateCount = records.length - uniqueRecords.length;

    if (mode === "preview") {
      return {
        ok: true,
        mode: "preview",
        validCount: uniqueRecords.length,
        duplicateCount,
        message: `Đã kiểm tra ${files.length} tệp: ${uniqueRecords.length} bản ghi hợp lệ${duplicateCount ? `, bỏ qua ${duplicateCount} dòng trùng hoàn toàn` : ""}. Chưa lưu dữ liệu.`,
      };
    }

    let importedCount = 0;
    await prisma.$transaction(async (tx) => {
      const model = (tx as any)[cfg.model];
      const res = await model.createMany({
        data: uniqueRecords,
        skipDuplicates: true,
      });
      importedCount = res?.count ?? uniqueRecords.length;
      await tx.auditLog.create({
        data: {
          userId: user.id,
          action: "IMPORT_MULTI_SOURCE",
          entity: cfg.model,
          entityId: `count:${importedCount}`,
        },
      });
    });

    revalidatePath(`/dashboard/${key}`);
    revalidatePath("/dashboard");
    return {
      ok: true,
      mode: "import",
      importedCount,
      duplicateCount,
      message: `Đã nhập ${importedCount} bản ghi từ ${files.length} tệp vào phân hệ "${cfg.title}"${duplicateCount ? `; đã bỏ qua ${duplicateCount} dòng trùng trong tệp nhập` : ""}.`,
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Không thể đọc tệp.";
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
    .replace(/[\\u0300-\\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

function householdMemberKey(record: Record<string, unknown>) {
  const birthDate = record.birthDate instanceof Date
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
    const household = await prisma.household.findUnique({
      where: { id: householdId },
      select: { id: true, headName: true },
    });
    if (!household) {
      return { ok: false, mode, message: "Không tìm thấy hộ gia đình cần nhập." };
    }

    const files = formData.getAll("excelFile").filter(
      (value): value is File => value instanceof File && value.size > 0
    );
    if (!files.length) {
      return { ok: false, mode, message: "Vui lòng chọn ít nhất một tệp dữ liệu hợp lệ." };
    }
    if (files.length > MAX_IMPORT_FILES) {
      return { ok: false, mode, message: `Mỗi lượt chỉ chọn tối đa ${MAX_IMPORT_FILES} tệp.` };
    }
    if (files.some((file) => file.size > MAX_IMPORT_FILE_BYTES)) {
      return { ok: false, mode, message: "Mỗi tệp không được vượt quá 5 MB." };
    }
    if (files.reduce((sum, file) => sum + file.size, 0) > MAX_IMPORT_TOTAL_BYTES) {
      return { ok: false, mode, message: "Tổng dung lượng các tệp không được vượt quá 15 MB." };
    }

    const records: Record<string, unknown>[] = [];
    const errors: string[] = [];
    let totalRows = 0;
    for (const file of files) {
      const parsed = await parseMultiSourceImport(
        file.name,
        await file.arrayBuffer(),
        householdMemberImportFields,
        "resident"
      );
      totalRows += parsed.totalRows;
      records.push(...parsed.records);
      errors.push(...parsed.errors.map((error) => `${file.name}: ${error}`));
    }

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
      return {
        ok: false,
        mode,
        validCount: records.length,
        errors: errors.slice(0, 20),
        message: `Có ${errors.length} vấn đề (đọc được ${records.length}/${totalRows} dòng). Đã dừng; chưa có dữ liệu nào được lưu.`,
      };
    }
    if (!records.length) {
      return { ok: false, mode, message: "Không có bản ghi thành viên hợp lệ trong các tệp đã chọn." };
    }

    const existing = await prisma.resident.findMany({
      where: { householdId },
      select: { fullName: true, birthDate: true, gender: true, relationship: true },
    });
    const seen = new Set(existing.map((record) => householdMemberKey(record)));
    const uniqueRecords: Record<string, unknown>[] = [];
    for (const record of records) {
      const key = householdMemberKey(record);
      if (seen.has(key)) continue;
      seen.add(key);
      uniqueRecords.push(record);
    }
    const duplicateCount = records.length - uniqueRecords.length;

    if (mode === "preview") {
      return {
        ok: true,
        mode,
        validCount: uniqueRecords.length,
        duplicateCount,
        message: `Hộ ${household.headName}: ${uniqueRecords.length} thành viên mới sẵn sàng nhập${duplicateCount ? `; bỏ qua ${duplicateCount} bản ghi trùng với tệp hoặc dữ liệu trong hộ` : ""}. Chưa lưu dữ liệu.`,
      };
    }

    if (uniqueRecords.length) {
      await prisma.$transaction(async (tx) => {
        const created = await tx.resident.createMany({
          data: uniqueRecords.map((record) => ({
            householdId,
            fullName: String(record.fullName),
            birthDate: record.birthDate instanceof Date ? record.birthDate : null,
            gender: record.gender == null ? null : String(record.gender),
            relationship: record.relationship == null ? null : String(record.relationship),
          })),
        });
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

    revalidatePath("/dashboard");
    revalidatePath(`/dashboard/households/${householdId}`);
    return {
      ok: true,
      mode,
      importedCount: uniqueRecords.length,
      duplicateCount,
      message: `Đã nhập ${uniqueRecords.length} thành viên vào hộ ${household.headName}${duplicateCount ? `; bỏ qua ${duplicateCount} bản ghi trùng` : ""}.`,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Không thể đọc các tệp.";
    return { ok: false, mode, message: `Lỗi nhập thành viên: ${message}` };
  }
}
