"use server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { logout, requireEditor } from "@/lib/auth";
import { modules, type ModuleKey } from "@/lib/modules";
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
  errors?: string[];
};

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
    const file = formData.get("excelFile");
    if (!(file instanceof File) || file.size === 0) {
      return { ok: false, mode, message: "Vui lòng chọn tệp Excel (.xlsx) hợp lệ." };
    }
    if (file.size > 5 * 1024 * 1024) {
      return { ok: false, mode, message: "Tệp Excel vượt quá giới hạn 5 MB." };
    }

    const { parseWorkbookImport } = await import("@/exports/workbook");
    const parsed = await parseWorkbookImport(await file.arrayBuffer(), cfg.fields, cfg.model);

    if (parsed.errors.length > 0) {
      return {
        ok: false,
        mode,
        validCount: parsed.records.length,
        errors: parsed.errors.slice(0, 12),
        message: `Phát hiện ${parsed.errors.length} lỗi định dạng (hợp lệ ${parsed.records.length}/${parsed.totalRows} dòng). Vui lòng sửa tệp trước khi nhập.`,
      };
    }
    if (parsed.records.length === 0) {
      return { ok: false, mode, message: "Không có dòng dữ liệu nào trong tệp Excel." };
    }

    if (mode === "preview") {
      return {
        ok: true,
        mode: "preview",
        validCount: parsed.records.length,
        message: `Tệp hợp lệ: sẵn sàng nhập ${parsed.records.length} bản ghi vào "${cfg.title}".`,
      };
    }

    let importedCount = 0;
    await prisma.$transaction(async (tx) => {
      const model = (tx as any)[cfg.model];
      const res = await model.createMany({
        data: parsed.records,
        skipDuplicates: true,
      });
      importedCount = res?.count ?? parsed.records.length;
      await tx.auditLog.create({
        data: {
          userId: user.id,
          action: "IMPORT_EXCEL",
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
      message: `Đã nhập thành công ${importedCount} bản ghi vào phân hệ "${cfg.title}".`,
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Không thể đọc tệp Excel.";
    return { ok: false, mode, message: `Lỗi xử lý tệp Excel: ${msg}` };
  }
}
