import { currentUser } from "@/lib/auth";
import { modules, type ModuleKey } from "@/lib/modules";
import { prisma } from "@/lib/prisma";

function csvCell(value: unknown): string {
  let text = value instanceof Date
    ? value.toISOString().slice(0, 10)
    : String(value ?? "");
  // Treat stored text as text when opened in a spreadsheet.
  if (typeof value === "string" && /^[\s\uFEFF]*[=+\-@\t\r\n]/u.test(text)) {
    text = "'" + text;
  }
  return '"' + text.replaceAll('"', '""') + '"';
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ module: string }> },
) {
  const headers = { "Cache-Control": "private, no-store" };
  if (!(await currentUser())) {
    return new Response("Vui lòng đăng nhập.", { status: 401, headers });
  }

  const { module } = await params;
  if (!Object.hasOwn(modules, module)) {
    return new Response("Phân hệ không hợp lệ.", { status: 404, headers });
  }

  const config = modules[module as ModuleKey];
  const model = prisma[config.model as keyof typeof prisma] as unknown as {
    findMany(args: {
      orderBy: [{ updatedAt: "desc" }, { id: "asc" }];
      take: number;
    }): Promise<Record<string, unknown>[]>;
  };
  const rows = await model.findMany({
    orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
    take: 200,
  });

  if (new URL(request.url).searchParams.get("format") === "xlsx") {
    const { makeWorkbook } = await import("@/exports/workbook");
    try {
      const bytes = await makeWorkbook(config.title, config.fields, rows);
      return new Response(bytes, {headers: {
        ...headers,
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="ha-khe-${module}.xlsx"`,
      }});
    } catch (error) {
      if (!(error instanceof RangeError) || error.message !== "EXCEL_CELL_LIMIT") throw error;
      return new Response("Một ô vượt giới hạn 32.767 ký tự của Excel. Dùng Xuất CSV để lấy đầy đủ nội dung.", {status: 422, headers});
    }
  }
  const csv = [
    config.fields.map((field) => csvCell(field.label)).join(","),
    ...rows.map((row) =>
      config.fields.map((field) => csvCell(row[field.key])).join(",")
    ),
  ].join("\r\n");

  return new Response("\uFEFF" + csv + "\r\n", {
    headers: {
      ...headers,
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="ha-khe-' + module + '.csv"',
    },
  });
}
