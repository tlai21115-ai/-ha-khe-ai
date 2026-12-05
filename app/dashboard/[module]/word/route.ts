import { Document, HeadingLevel, Packer, Paragraph } from "docx";
import { currentUser } from "@/lib/auth";
import { modules, type ModuleKey } from "@/lib/modules";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request, {params}: {params: Promise<{module:string}>}) {
  const headers = {"Cache-Control":"private, no-store"};
  if (!await currentUser()) return new Response("Vui lòng đăng nhập.", {status:401, headers});
  const { module } = await params;
  if (!Object.hasOwn(modules, module)) return new Response(null, {status:404, headers});
  const config = modules[module as ModuleKey];
  const query = new URL(request.url).searchParams;
  const id = query.get("id");
  const model = (prisma as any)[config.model];
  const title = (id ? "Hồ sơ · " : "Báo cáo số lượng · ") + config.title;
  const lines: string[] = [];
  if (id) {
    const fields = config.fields.filter(f => f.key !== "phone" && query.getAll("field").includes(f.key));
    if (!fields.length) return new Response("Chọn trường cần xuất.", {status:400, headers});
    const record = await model.findUnique({where:{id}, select:Object.fromEntries(fields.map(f => [f.key,true]))});
    if (!record) return new Response("Không tìm thấy hồ sơ.", {status:404, headers});
    for (const field of fields) {
      const value = record[field.key];
      lines.push(field.label + ": " + (value instanceof Date ? value.toLocaleDateString("vi-VN",{timeZone:"UTC"}) : String(value ?? "—")));
    }
  } else {
    lines.push("Tổng số hồ sơ: " + await model.count());
  }
  const document = new Document({sections:[{children:[
    new Paragraph({text:title,heading:HeadingLevel.TITLE}),
    ...lines.map(text => new Paragraph(text)),
    new Paragraph("Ngày xuất: " + new Date().toLocaleDateString("vi-VN",{timeZone:"Asia/Ho_Chi_Minh"}))
  ]}]});
  return new Response(await Packer.toBlob(document), {headers:{...headers,
    "Content-Type":"application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "Content-Disposition":`attachment; filename="ha-khe-${module}.docx"`
  }});
}
