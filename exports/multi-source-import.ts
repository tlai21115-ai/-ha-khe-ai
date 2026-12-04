import ExcelJS from "exceljs";
import JSZip from "jszip";
import type { Field } from "@/lib/modules";
import { parseWorkbookImport, type ParsedImportResult } from "@/exports/workbook";

const MAX_ROWS = 500;
const MAX_DOCX_XML_BYTES = 8 * 1024 * 1024;
const MAX_TEXT_BYTES = 5 * 1024 * 1024;

function decodeText(bytes: ArrayBuffer): string {
  const view = new Uint8Array(bytes);
  if (view[0] === 0xff && view[1] === 0xfe) {
    return new TextDecoder("utf-16le").decode(bytes);
  }
  if (view[0] === 0xfe && view[1] === 0xff) {
    return new TextDecoder("utf-16be").decode(bytes);
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    try {
      return new TextDecoder("windows-1258", { fatal: true }).decode(bytes);
    } catch {
      throw new Error("Không đọc được mã hóa tệp. Hãy lưu tệp thành UTF-8 rồi thử lại.");
    }
  }
}

function countOutsideQuotes(line: string, delimiter: string) {
  let count = 0;
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    if (line[i] === '"') {
      if (quoted && line[i + 1] === '"') i++;
      else quoted = !quoted;
    } else if (!quoted && line[i] === delimiter) {
      count++;
    }
  }
  return count;
}

function parseDelimited(text: string, ext: string): string[][] {
  const clean = text.replace(/^\uFEFF/, "");
  const firstLine = clean.split(/\r?\n/, 1)[0] ?? "";
  const candidates = ext === "tsv" ? ["\t", ",", ";"] : ["\t", ",", ";", "|"];
  const delimiter = candidates
    .map((value) => ({ value, count: countOutsideQuotes(firstLine, value) }))
    .sort((a, b) => b.count - a.count)[0];
  if (!delimiter || delimiter.count === 0) {
    throw new Error("Không nhận diện được dấu phân cách cột. Hãy dùng CSV/TSV có hàng tiêu đề.");
  }

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < clean.length; i++) {
    const char = clean[i];
    if (char === '"') {
      if (quoted && clean[i + 1] === '"') {
        cell += '"';
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (!quoted && char === delimiter.value) {
      row.push(cell);
      cell = "";
    } else if (!quoted && (char === "\n" || char === "\r")) {
      if (char === "\r" && clean[i + 1] === "\n") i++;
      row.push(cell);
      if (row.some((value) => value.trim() !== "")) rows.push(row);
      row = [];
      cell = "";
      if (rows.length > MAX_ROWS + 1) break;
    } else {
      cell += char;
    }
  }
  if (cell !== "" || row.length) {
    row.push(cell);
    if (row.some((value) => value.trim() !== "")) rows.push(row);
  }
  if (quoted) throw new Error("Tệp có dấu ngoặc kép chưa đóng.");
  if (rows.length > MAX_ROWS + 1) {
    throw new Error("Vượt quá giới hạn 500 dòng dữ liệu mỗi lần nhập.");
  }
  return rows;
}

function objectRows(value: unknown): Record<string, unknown>[] {
  let rows = value;
  if (rows && !Array.isArray(rows) && typeof rows === "object") {
    const container = rows as Record<string, unknown>;
    rows = container.records ?? container.data ?? container.items ?? container.rows;
  }
  if (!Array.isArray(rows) || rows.some((row) => !row || typeof row !== "object" || Array.isArray(row))) {
    throw new Error("JSON cần là mảng các bản ghi hoặc có trường records/data/items chứa mảng bản ghi.");
  }
  if (rows.length > MAX_ROWS) throw new Error("Vượt quá giới hạn 500 dòng dữ liệu mỗi lần nhập.");
  return rows as Record<string, unknown>[];
}

function decodeXml(value: string): string {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&#x([\da-f]+);/gi, (_, code: string) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'").replace(/&amp;/g, "&");
}

function xmlRows(xml: string): Record<string, unknown>[] {
  if (/<!\s*(DOCTYPE|ENTITY)|<\?xml-stylesheet/i.test(xml)) {
    throw new Error("XML có khai báo không được hỗ trợ. Hãy lưu lại dưới dạng XML thông thường.");
  }
  const recordPattern = /<(record|row|item|resident|person|citizen|household)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi;
  const records: Record<string, unknown>[] = [];
  for (const match of xml.matchAll(recordPattern)) {
    const inner = match[2];
    const record: Record<string, unknown> = {};
    const fieldPattern = /<([\w:.-]+)(?:\s[^>]*)?>([\s\S]*?)<\/\1\s*>/g;
    for (const field of inner.matchAll(fieldPattern)) {
      const key = field[1].split(":").pop() ?? field[1];
      if (/<[\w:.-]+\b/.test(field[2])) continue;
      record[key] = decodeXml(field[2].trim());
    }
    if (Object.keys(record).length) records.push(record);
    if (records.length > MAX_ROWS) break;
  }
  if (records.length === 0) {
    throw new Error("Không tìm thấy bản ghi XML dạng record/row/item có các trường con.");
  }
  if (records.length > MAX_ROWS) throw new Error("Vượt quá giới hạn 500 dòng dữ liệu mỗi lần nhập.");
  return records;
}

function cellText(value: unknown): string {
  if (value == null) return "";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

async function parseRows(
  rows: Array<string[] | Record<string, unknown>>,
  fields: readonly Field[],
  modelName: string
): Promise<ParsedImportResult> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Dữ liệu");
  const headers = rows.length && !Array.isArray(rows[0]) ? Object.keys(rows[0] as Record<string, unknown>) : [];
  for (const row of rows) {
    sheet.addRow(Array.isArray(row) ? row : headers.map((key) => cellText((row as Record<string, unknown>)[key])));
  }
  const buffer = await workbook.xlsx.writeBuffer();
  const arrayBuffer = new Uint8Array(buffer as unknown as Uint8Array).buffer as ArrayBuffer;
  return parseWorkbookImport(arrayBuffer, fields, modelName);
}


async function parseWordDocument(
  bytes: ArrayBuffer,
  fields: readonly Field[],
  modelName: string
): Promise<ParsedImportResult> {
  const archive = await JSZip.loadAsync(bytes);
  const document = archive.file("word/document.xml");
  if (!document) {
    return { records: [], errors: ["Không tìm thấy nội dung Word document.xml trong tệp."], totalRows: 0 };
  }
  const declaredSize = (document as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize;
  if (declaredSize && declaredSize > MAX_DOCX_XML_BYTES) {
    return { records: [], errors: ["Nội dung Word vượt quá giới hạn xử lý 8 MB."], totalRows: 0 };
  }
  const xml = await document.async("string");
  if (new TextEncoder().encode(xml).byteLength > MAX_DOCX_XML_BYTES) {
    return { records: [], errors: ["Nội dung Word vượt quá giới hạn xử lý 8 MB."], totalRows: 0 };
  }
  if (/<!\s*(DOCTYPE|ENTITY)/i.test(xml)) {
    return { records: [], errors: ["Tệp Word chứa khai báo XML không được hỗ trợ."], totalRows: 0 };
  }

  const tables = [...xml.matchAll(/<w:tbl\b[^>]*>([\s\S]*?)<\/w:tbl>/g)];
  if (!tables.length) {
    return { records: [], errors: ["Tệp Word cần có bảng dữ liệu với hàng đầu tiên là tiêu đề cột."], totalRows: 0 };
  }

  let headerError = "";
  for (const table of tables) {
    const rows: string[][] = [];
    for (const row of table[1].matchAll(/<w:tr\b[^>]*>([\s\S]*?)<\/w:tr>/g)) {
      const cells = [...row[1].matchAll(/<w:tc\b[^>]*>([\s\S]*?)<\/w:tc>/g)].map((cell) => {
        const paragraphs = [...cell[1].matchAll(/<w:p\b[^>]*>([\s\S]*?)<\/w:p>/g)];
        const text = paragraphs.map((paragraph) => [...paragraph[1].matchAll(/<w:t\b[^>]*>([\s\S]*?)<\/w:t>/g)]
          .map((part) => decodeXml(part[1])).join("")).join(" ");
        return text.replace(/\s+/g, " ").trim();
      });
      if (cells.length) rows.push(cells);
      if (rows.length > MAX_ROWS + 1) {
        return { records: [], errors: ["Vượt quá giới hạn tối đa 500 dòng dữ liệu mỗi lần nhập."], totalRows: 0 };
      }
    }
    if (rows.length < 2) continue;
    const result = await parseRows(rows, fields, modelName);
    if (result.errors.some((error) => error.includes("Không nhận diện được tiêu đề cột"))) {
      headerError = result.errors[0];
      continue;
    }
    return result;
  }
  return {
    records: [],
    errors: [headerError || "Không tìm thấy bảng Word có tiêu đề và ít nhất một hàng dữ liệu."],
    totalRows: 0,
  };
}

export async function parseMultiSourceImport(
  fileName: string,
  bytes: ArrayBuffer,
  fields: readonly Field[],
  modelName: string
): Promise<ParsedImportResult> {
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  if (!["xlsx", "csv", "tsv", "txt", "json", "xml", "docx"].includes(ext)) {
    return {
      records: [],
      errors: [ext === "xls"
        ? "Tệp .xls đời cũ chưa hỗ trợ. Hãy mở bằng Excel và lưu lại dưới dạng .xlsx."
        : `Định dạng .${ext || "không rõ"} chưa hỗ trợ. Dùng XLSX, CSV, TSV, TXT, JSON, XML hoặc DOCX.`],
      totalRows: 0,
    };
  }
  if (bytes.byteLength === 0 || bytes.byteLength > MAX_TEXT_BYTES) {
    return { records: [], errors: ["Tệp rỗng hoặc vượt quá giới hạn 5 MB."], totalRows: 0 };
  }
  if (ext === "xlsx") return parseWorkbookImport(bytes, fields, modelName);
  if (ext === "docx") {
    try {
      return await parseWordDocument(bytes, fields, modelName);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Không thể đọc tệp Word.";
      return { records: [], errors: [`Tệp Word không hợp lệ hoặc bị hỏng: ${message}`], totalRows: 0 };
    }
  }

  try {
    const text = decodeText(bytes);
    if (ext === "json") {
      return parseRows(objectRows(JSON.parse(text)), fields, modelName);
    }
    if (ext === "xml") {
      return parseRows(xmlRows(text), fields, modelName);
    }
    const rows = parseDelimited(text, ext);
    if (rows.length < 2) {
      throw new Error("Tệp không có hàng dữ liệu sau hàng tiêu đề.");
    }
    return parseRows(rows, fields, modelName);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Không thể đọc tệp.";
    return { records: [], errors: [message], totalRows: 0 };
  }
}
