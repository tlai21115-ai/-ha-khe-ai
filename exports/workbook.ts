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
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const HEADER_ALIASES: Record<string, string[]> = {
  fullName: [
    "Họ tên",
    "Họ và tên",
    "Họ tên nhân khẩu",
    "Họ tên công dân",
    "Tên công dân",
    "Họ tên thành viên",
    "Thành viên",
    "Họ và tên thành viên",
    "Tên",
  ],
  headName: [
    "Chủ hộ",
    "Họ tên chủ hộ",
    "Họ và tên chủ hộ",
    "Tên chủ hộ",
    "Chủ hộ gia đình",
    "Họ tên",
    "Họ và tên",
  ],
  householdNo: ["Mã hộ", "Số hộ", "Mã số hộ", "Số sổ hộ khẩu", "Mã hộ gia đình"],
  birthDate: ["Ngày sinh", "Ngày tháng năm sinh", "NTNS", "Sinh ngày"],
  birthYear: ["Năm sinh", "SN"],
  gender: ["Giới tính", "Nam/Nữ", "Phái"],
  relationship: ["Quan hệ", "Quan hệ với chủ hộ", "QH với chủ hộ", "Mối quan hệ"],
  address: ["Địa chỉ", "Địa chỉ cũ", "Địa chỉ thường trú", "Nơi ở", "Nơi cư trú"],
  area: ["Khu vực", "Khu vực / xóm", "Thôn", "Địa bàn", "Xóm", "Thôn / xóm"],
  phone: ["Điện thoại", "Số điện thoại", "SĐT", "SDT", "Điện thoại liên hệ"],
  category: ["Diện quản lý", "Đối tượng", "Phân loại"],
  status: ["Tình trạng", "Tình trạng / kết quả", "Kết quả", "Trạng thái", "Trạng thái xử lý"],
  reviewYear: ["Năm tuyển quân", "Đợt tuyển quân", "Năm gọi nhập ngũ"],
  position: ["Chức vụ", "Vai trò"],
  unionStatus: ["Tình trạng sinh hoạt", "Trạng thái đoàn viên", "Sinh hoạt đoàn"],
  mapSheetNo: ["Số tờ", "Tờ bản đồ", "Số tờ bản đồ"],
  parcelNo: ["Số thửa", "Thửa đất", "Số thửa đất"],
  areaM2: ["Diện tích", "Diện tích (m2)", "Diện tích (m²)", "DT (m2)"],
  landType: ["Loại đất", "Mục đích sử dụng"],
  relatedName: ["Người / hộ liên quan", "Chủ sử dụng", "Họ tên chủ đất", "Người liên quan"],
  location: ["Vị trí", "Vị trí / địa chỉ", "Xứ đồng", "Địa điểm"],
  documentRef: ["Số hiệu giấy tờ", "Số giấy tờ", "Số sổ đỏ", "GCN"],
  platform: ["Nền tảng", "Kênh"],
  name: ["Tên trang / nhóm", "Tên trang", "Tên nhóm"],
  url: ["Liên kết", "Đường dẫn", "Link"],
  manager: ["Người phụ trách", "Quản trị viên"],
  purpose: ["Mục đích"],
  memberCount: ["Số thành viên", "Thành viên"],
  plannedAt: ["Thời gian dự kiến", "Ngày đăng", "Lịch đăng"],
  campaign: ["Chiến dịch"],
  content: ["Nội dung"],
  code: ["Số / ký hiệu", "Số hiệu", "Số văn bản", "Ký hiệu"],
  title: ["Tên văn bản", "Tiêu đề", "Tiêu đề bài đăng", "Tên hồ sơ"],
  documentType: ["Loại văn bản", "Thể loại"],
  direction: ["Chiều văn bản", "Đến / Đi", "Phân luồng"],
  issuedAt: ["Ngày ban hành", "Ngày ký"],
  receivedAt: ["Ngày nhận", "Ngày đến"],
  summary: ["Trích yếu", "Tóm tắt", "Nội dung trích yếu"],
  fileKey: ["Mã tệp lưu trữ", "Mã tệp"],
  notes: ["Ghi chú", "Chú thích", "Ghi chú thêm"],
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
  matchedHeaders?: string[];
  headerRowIndex?: number;
  rowIssues?: { rowIndex: number; record: Record<string, string>; error: string }[];
};

function isLegacyOleBinary(bytes: ArrayBuffer): boolean {
  const view = new Uint8Array(bytes, 0, Math.min(8, bytes.byteLength));
  return (
    view.length >= 4 &&
    view[0] === 0xd0 &&
    view[1] === 0xcf &&
    view[2] === 0x11 &&
    view[3] === 0xe0
  );
}

function normalizePhoneCell(raw: unknown): string {
  if (raw == null) return "";
  if (typeof raw === "number" && Number.isFinite(raw)) {
    const digits = String(Math.trunc(raw));
    // Restore leading 0 stripped by Excel for 9-digit Vietnamese mobile numbers (3/5/7/8/9xxxxxxxx)
    if (digits.length === 9 && /^[35789]/.test(digits)) {
      return "0" + digits;
    }
    return digits;
  }
  const str = String(raw).trim();
  const stripped = str.startsWith("'") && /^'[=+\-@]/.test(str) ? str.slice(1) : str;
  const compact = stripped.replace(/[\s.-]+/g, "");
  if (compact.length === 9 && /^[35789]\d{8}$/.test(compact)) {
    return "0" + compact;
  }
  return stripped;
}

function extractBirthYear(raw: unknown): number | null {
  if (raw == null || raw === "") return null;
  if (raw instanceof Date && Number.isFinite(raw.getTime())) {
    const y = raw.getUTCFullYear();
    return y >= 1900 && y <= 2100 ? y : null;
  }
  if (typeof raw === "number" && Number.isFinite(raw)) {
    if (raw >= 1900 && raw <= 2100) return Math.trunc(raw);
    if (raw > 2000 && raw < 90000) {
      const d = parseExcelDate(raw);
      if (d) return d.getUTCFullYear();
    }
    return null;
  }
  const str = String(raw).trim();
  if (/^\d{4}$/.test(str)) {
    const y = Number(str);
    return y >= 1900 && y <= 2100 ? y : null;
  }
  const d = parseExcelDate(str);
  if (d) {
    const y = d.getUTCFullYear();
    return y >= 1900 && y <= 2100 ? y : null;
  }
  const m = /(19\d{2}|20\d{2})/.exec(str);
  return m ? Number(m[1]) : null;
}

export async function parseWorkbookImport(
  bytes: ArrayBuffer,
  fields: readonly Field[],
  modelName: string
): Promise<ParsedImportResult> {
  if (isLegacyOleBinary(bytes)) {
    return {
      records: [],
      errors: [
        "Tệp Excel .xls đời cũ chưa hỗ trợ trực tiếp. Hãy mở bằng Excel và lưu lại dưới dạng .xlsx rồi nhập lại.",
      ],
      totalRows: 0,
    };
  }
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(bytes);
  const sheet = workbook.worksheets[0];
  if (!sheet) {
    return { records: [], errors: ["Tệp Excel không có trang tính (worksheet) nào."], totalRows: 0 };
  }

  // Scan rows 1..5 to automatically detect the header row (handles Vietnamese documents with title banners on row 1-2)
  const hasBirthYearField = fields.some((f) => f.key === "birthYear") && !fields.some((f) => f.key === "birthDate");
  let headerRowIndex = 1;
  let colToField = new Map<number, Field>();
  let matchedHeaders: string[] = [];

  const maxScan = Math.min(5, Math.max(1, sheet.rowCount));
  for (let candidateRow = 1; candidateRow <= maxScan; candidateRow++) {
    const row = sheet.getRow(candidateRow);
    const candidateMap = new Map<number, Field>();
    const candidateLabels: string[] = [];
    row.eachCell({ includeEmpty: false }, (cell, colNumber) => {
      const rawHeader = String(unwrapCellValue(cell.value) ?? "").trim();
      if (!rawHeader) return;
      const norm = normalizeHeader(rawHeader);
      let matched = fields.find((field) =>
        [field.label, field.key, ...(HEADER_ALIASES[field.key] ?? [])].some(
          (header) => normalizeHeader(header) === norm
        )
      );
      if (!matched && hasBirthYearField && ["ngay sinh", "ngay thang nam sinh", "ntns", "birthdate"].includes(norm)) {
        matched = fields.find((f) => f.key === "birthYear");
      }
      if (matched) {
        candidateMap.set(colNumber, matched);
        if (!candidateLabels.includes(matched.label)) candidateLabels.push(matched.label);
      }
    });
    if (candidateMap.size > colToField.size) {
      headerRowIndex = candidateRow;
      colToField = candidateMap;
      matchedHeaders = candidateLabels;
      if (candidateRow === 1 && candidateMap.size >= 1) break;
    }
  }

  if (colToField.size === 0) {
    const expectedLabels = fields.map((f) => f.label).join(", ");
    return {
      records: [],
      errors: [
        `Không nhận diện được tiêu đề cột ở 5 dòng đầu. Hàng tiêu đề cần chứa tên cột tiếng Việt phù hợp (${expectedLabels}) hoặc tải tệp mẫu Excel (.xlsx).`,
      ],
      totalRows: 0,
    };
  }

  const records: Record<string, unknown>[] = [];
  const errors: string[] = [];
  const rowIssues: { rowIndex: number; record: Record<string, string>; error: string }[] = [];
  let totalRows = 0;

  for (let rowIndex = headerRowIndex + 1; rowIndex <= sheet.rowCount; rowIndex++) {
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
      errors.push("Vượt quá giới hạn tối đa 500 dòng mỗi lần nhập. Vui lòng tách nhỏ tệp.");
      break;
    }

    const record: Record<string, unknown> = {};
    const editableSnapshot: Record<string, string> = {};
    const rowErrors: string[] = [];

    for (const field of fields) {
      const raw = rawValues.get(field.key);
      const str = raw == null ? "" : raw instanceof Date && Number.isFinite(raw.getTime()) ? raw.toISOString().slice(0, 10) : String(raw).trim();
      editableSnapshot[field.key] = field.key === "phone" ? normalizePhoneCell(raw) : str;

      if (field.required && !str) {
        rowErrors.push(`thiếu trường bắt buộc "${field.label}"`);
        continue;
      }

      if (!str) {
        if (modelName === "socialPost" && field.key === "status") {
          record.status = "DRAFT";
          editableSnapshot[field.key] = "DRAFT";
        } else {
          record[field.key] = null;
        }
        continue;
      }

      if (field.key === "birthYear" && field.type === "number") {
        const y = extractBirthYear(raw);
        if (y === null) {
          rowErrors.push(`"${field.label}" (${str}) không phải năm sinh hợp lệ (vd: 2005 hoặc 04/06/2005)`);
          continue;
        }
        record[field.key] = y;
        editableSnapshot[field.key] = String(y);
      } else if (field.type === "number") {
        const cleaned = str.replace(/\s+/g, "").replace(",", ".");
        const n = typeof raw === "number" ? raw : Number(cleaned);
        if (!Number.isFinite(n)) {
          rowErrors.push(`giá trị "${field.label}" (${str}) không phải số hợp lệ`);
          continue;
        }
        record[field.key] = n;
        editableSnapshot[field.key] = String(n);
      } else if (field.type === "date") {
        const d = parseExcelDate(raw);
        if (!d) {
          rowErrors.push(`ngày "${field.label}" (${str}) không hợp lệ (dùng dd/mm/yyyy)`);
          continue;
        }
        record[field.key] = d;
        editableSnapshot[field.key] = d.toISOString().slice(0, 10);
      } else if (field.type === "select" && field.options?.length) {
        const matchedOption = field.options.find(
          (opt) => normalizeHeader(opt) === normalizeHeader(str)
        );
        if (!matchedOption) {
          rowErrors.push(`"${field.label}" (${str}) phải thuộc: ${field.options.join(", ")}`);
          continue;
        }
        record[field.key] = matchedOption;
        editableSnapshot[field.key] = matchedOption;
      } else if (field.key === "phone") {
        const phone = normalizePhoneCell(raw);
        record[field.key] = phone;
        editableSnapshot[field.key] = phone;
      } else {
        const cleanVal = str.startsWith("'") && /^'[=+\-@]/.test(str) ? str.slice(1) : str;
        record[field.key] = cleanVal;
        editableSnapshot[field.key] = cleanVal;
      }
    }

    if (rowErrors.length === 0) {
      records.push(record);
    } else {
      const msg = `Dòng ${rowIndex}: ${rowErrors.join("; ")}.`;
      errors.push(msg);
      rowIssues.push({ rowIndex, record: editableSnapshot, error: msg });
    }
  }

  return { records, errors, totalRows, matchedHeaders, headerRowIndex, rowIssues };
}
