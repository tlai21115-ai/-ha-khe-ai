import ExcelJS from "exceljs";
import type { Field } from "@/lib/modules";

export async function makeWorkbook(
  title: string,
  fields: readonly Field[],
  rows: Record<string, unknown>[]
) {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Danh sách", { views: [{ state: "frozen", ySplit: 1 }] });
  workbook.title = title;
  sheet.columns = fields.map(({ key, label }) => ({
    key,
    header: label,
    width: Math.min(44, Math.max(18, label.length + 5)),
  }));
  for (const record of rows) {
    sheet.addRow(
      fields.map((field) => {
        const value = record[field.key];
        if (value == null) return null;
        if (field.type === "number") return Number(value);
        if (value instanceof Date) return value;
        const text = String(value);
        if (text.length > 32767) throw new RangeError("EXCEL_CELL_LIMIT");
        return text;
      })
    );
  }
  fields.forEach((field, index) => {
    if (field.type === "date") sheet.getColumn(index + 1).numFmt = "dd/mm/yyyy";
  });
  sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  sheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF176044" } };
  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: fields.length } };
  return new Uint8Array(await workbook.xlsx.writeBuffer());
}

export async function makeTemplateWorkbook(title: string, fields: readonly Field[]) {
  const sampleRow: Record<string, unknown> = {};
  for (const field of fields) {
    if (field.type === "number") sampleRow[field.key] = field.key === "areaM2" ? 120.5 : 2000;
    else if (field.type === "date") sampleRow[field.key] = new Date("2026-01-15T00:00:00Z");
    else if (field.type === "select" && field.options?.length) sampleRow[field.key] = field.options[0];
    else sampleRow[field.key] = field.required ? `${field.label} (Mẫu)` : "";
  }
  return makeWorkbook(`Mẫu nhập · ${title}`, fields, [sampleRow]);
}

function normalizeHeader(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\\u0300-\\u036f]/g, "")
    .toLowerCase()
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const HEADER_ALIASES: Record<string, string[]> = {
  fullName: ["Họ tên", "Họ tên nhân khẩu", "Họ tên công dân", "Tên công dân"],
  headName: ["Họ tên chủ hộ", "Tên chủ hộ", "Chủ hộ gia đình"],
  householdNo: ["Số hộ", "Mã số hộ"],
  birthDate: ["Ngày sinh", "Ngày tháng năm sinh"],
  birthYear: ["Năm sinh"],
  gender: ["Giới tính"],
  relationship: ["Quan hệ", "Quan hệ với chủ hộ"],
  address: ["Địa chỉ cũ", "Địa chỉ thường trú", "Nơi ở"],
  area: ["Thôn", "Địa bàn", "Xóm"],
  phone: ["Số điện thoại", "SĐT", "Điện thoại liên hệ"],
  reviewYear: ["Năm tuyển quân"],
};

function unwrapCellValue(raw: ExcelJS.CellValue): unknown {
  if (raw == null) return null;
  if (raw instanceof Date) return raw;
  if (typeof raw === "object") {
    if ("result" in raw && raw.result !== undefined) return unwrapCellValue(raw.result as ExcelJS.CellValue);
    if ("richText" in raw && Array.isArray(raw.richText)) {
      return raw.richText.map((part) => part.text ?? "").join("");
    }
    if ("text" in raw && typeof raw.text === "string") return raw.text;
    if ("error" in raw) return null;
  }
  return raw;
}

function parseExcelDate(raw: unknown): Date | null {
  if (raw == null || raw === "") return null;
  if (raw instanceof Date) {
    return Number.isFinite(raw.getTime()) ? raw : null;
  }
  if (typeof raw === "number" && Number.isFinite(raw)) {
    // Excel serial date (days since 1899-12-30)
    const utcMs = Math.round((raw - 25569) * 86400 * 1000);
    const d = new Date(utcMs);
    return Number.isFinite(d.getTime()) ? d : null;
  }
  const str = String(raw).trim();
  if (!str) return null;
  const vn = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(str);
  if (vn) {
    const [, dd, mm, yyyy] = vn.map(Number);
    const d = new Date(Date.UTC(yyyy, mm - 1, dd));
    if (d.getUTCFullYear() === yyyy && d.getUTCMonth() === mm - 1 && d.getUTCDate() === dd) return d;
    return null;
  }
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(str);
  if (iso) {
    const [, yyyy, mm, dd] = iso.map(Number);
    const d = new Date(Date.UTC(yyyy, mm - 1, dd));
    if (d.getUTCFullYear() === yyyy && d.getUTCMonth() === mm - 1 && d.getUTCDate() === dd) return d;
    return null;
  }
  const fallback = new Date(str);
  return Number.isFinite(fallback.getTime()) ? fallback : null;
}

export type ParsedImportResult = {
  records: Record<string, unknown>[];
  errors: string[];
  totalRows: number;
};

export async function parseWorkbookImport(
  bytes: ArrayBuffer,
  fields: readonly Field[],
  modelName: string
): Promise<ParsedImportResult> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(bytes);
  const sheet = workbook.worksheets[0];
  if (!sheet) {
    return { records: [], errors: ["Tệp Excel không có trang tính (worksheet) nào."], totalRows: 0 };
  }

  const headerRow = sheet.getRow(1);
  const colToField = new Map<number, Field>();
  headerRow.eachCell({ includeEmpty: false }, (cell, colNumber) => {
    const rawHeader = String(unwrapCellValue(cell.value) ?? "").trim();
    if (!rawHeader) return;
    const norm = normalizeHeader(rawHeader);
    const matched = fields.find((field) =>
      [field.label, field.key, ...(HEADER_ALIASES[field.key] ?? [])]
        .some((header) => normalizeHeader(header) === norm)
    );
    if (matched) colToField.set(colNumber, matched);
  });

  if (colToField.size === 0) {
    return {
      records: [],
      errors: [
        "Không nhận diện được tiêu đề cột ở dòng 1. Kiểm tra tên cột hoặc tải tệp mẫu Excel (.xlsx).",
      ],
      totalRows: 0,
    };
  }

  const records: Record<string, unknown>[] = [];
  const errors: string[] = [];
  let totalRows = 0;

  for (let rowIndex = 2; rowIndex <= sheet.rowCount; rowIndex++) {
    const row = sheet.getRow(rowIndex);
    let hasValue = false;
    const rawValues = new Map<string, unknown>();

    colToField.forEach((field, colNumber) => {
      const val = unwrapCellValue(row.getCell(colNumber).value);
      if (val !== null && val !== undefined && String(val).trim() !== "") {
        hasValue = true;
      }
      rawValues.set(field.key, val);
    });

    if (!hasValue) continue;
    totalRows++;
    if (totalRows > 500) {
      errors.push("Vượt quá giới hạn tối đa 500 dòng mỗi lần nhập. Vui lòng tách nhỏ tệp Excel.");
      break;
    }

    const record: Record<string, unknown> = {};
    let rowOk = true;

    for (const field of fields) {
      const raw = rawValues.get(field.key);
      const str = raw == null ? "" : String(raw).trim();

      if (field.required && !str) {
        errors.push(`Dòng ${rowIndex}: thiếu trường bắt buộc "${field.label}".`);
        rowOk = false;
        continue;
      }

      if (!str) {
        if (modelName === "socialPost" && field.key === "status") {
          record.status = "DRAFT";
        } else {
          record[field.key] = null;
        }
        continue;
      }

      if (field.type === "number") {
        const cleaned = str.replace(/\s+/g, "").replace(",", ".");
        const n = typeof raw === "number" ? raw : Number(cleaned);
        if (!Number.isFinite(n)) {
          errors.push(`Dòng ${rowIndex}: giá trị "${field.label}" (${str}) không phải số hợp lệ.`);
          rowOk = false;
          continue;
        }
        record[field.key] = n;
      } else if (field.type === "date") {
        const d = parseExcelDate(raw);
        if (!d) {
          errors.push(`Dòng ${rowIndex}: ngày "${field.label}" (${str}) không hợp lệ (dùng dd/mm/yyyy).`);
          rowOk = false;
          continue;
        }
        record[field.key] = d;
      } else if (field.type === "select" && field.options?.length) {
        const matchedOption = field.options.find(
          (opt) => normalizeHeader(opt) === normalizeHeader(str)
        );
        if (!matchedOption) {
          errors.push(
            `Dòng ${rowIndex}: "${field.label}" (${str}) phải thuộc: ${field.options.join(", ")}.`
          );
          rowOk = false;
          continue;
        }
        record[field.key] = matchedOption;
      } else {
        // Strip leading single quote used for CSV formula-injection escaping if present
        record[field.key] = str.startsWith("'") && /^'[=+\-@]/.test(str) ? str.slice(1) : str;
      }
    }

    if (rowOk) records.push(record);
  }

  return { records, errors, totalRows };
}
