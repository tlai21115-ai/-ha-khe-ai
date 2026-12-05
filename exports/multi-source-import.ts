import { inflateSync } from "node:zlib";
import ExcelJS from "exceljs";
import JSZip from "jszip";
import type { Field } from "@/lib/modules";
import { parseWorkbookImport, type ParsedImportResult } from "@/exports/workbook";

const MAX_ROWS = 500;
const MAX_DOCX_XML_BYTES = 8 * 1024 * 1024;
const MAX_ZIP_UNCOMPRESSED_BYTES = 8 * 1024 * 1024;
const MAX_ZIP_FILES = 5;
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
    throw new Error("Không nhận diện được dấu phân cách cột. Hãy dùng bảng có hàng đầu là tiêu đề cột (phân cách bằng Tab, dấu phẩy, chấm phẩy hoặc |).");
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

export async function parseRowsMatrix(
  rows: Array<string[] | Record<string, unknown>>,
  fields: readonly Field[],
  modelName: string
): Promise<ParsedImportResult> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Dữ liệu");
  if (rows.length && !Array.isArray(rows[0])) {
    const headerSet = new Set<string>();
    for (const row of rows) {
      for (const key of Object.keys(row as Record<string, unknown>)) {
        headerSet.add(key);
      }
    }
    const headers = Array.from(headerSet);
    sheet.addRow(headers);
    for (const row of rows) {
      const obj = row as Record<string, unknown>;
      sheet.addRow(headers.map((key) => cellText(obj[key])));
    }
  } else {
    for (const row of rows) {
      sheet.addRow(row as string[]);
    }
  }
  const buffer = await workbook.xlsx.writeBuffer();
  const copied = Uint8Array.from(buffer as unknown as Uint8Array);
  return parseWorkbookImport(copied.buffer, fields, modelName);
}

function isLegacyOleMagic(bytes: ArrayBuffer): boolean {
  const view = new Uint8Array(bytes, 0, Math.min(8, bytes.byteLength));
  return (
    view.length >= 4 &&
    view[0] === 0xd0 &&
    view[1] === 0xcf &&
    view[2] === 0x11 &&
    view[3] === 0xe0
  );
}

function extractWordCellText(cellXml: string): string {
  const paragraphs = [...cellXml.matchAll(/<w:p\b[^>]*>([\s\S]*?)<\/w:p>/g)];
  const parts = paragraphs.map((paragraph) => {
    const normalized = paragraph[1].replace(/<w:(?:br|cr|tab)\b[^>]*\/?>/g, "<w:t> </w:t>");
    return [...normalized.matchAll(/<w:t\b[^>]*>([\s\S]*?)<\/w:t>/g)]
      .map((part) => decodeXml(part[1]))
      .join("");
  });
  return parts.join(" ").replace(/\s+/g, " ").trim();
}

async function parseWordDocument(
  bytes: ArrayBuffer,
  fields: readonly Field[],
  modelName: string
): Promise<ParsedImportResult> {
  if (isLegacyOleMagic(bytes)) {
    return {
      records: [],
      errors: [
        "Tệp Word .doc đời cũ chưa hỗ trợ trực tiếp. Hãy mở bằng Microsoft Word (hoặc LibreOffice/Google Docs) và lưu lại dưới dạng .docx rồi nhập lại.",
      ],
      totalRows: 0,
    };
  }
  const archive = await JSZip.loadAsync(bytes);
  const document = archive.file("word/document.xml");
  if (!document) {
    return { records: [], errors: ["Không tìm thấy nội dung Word document.xml trong tệp .docx."], totalRows: 0 };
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
    return {
      records: [],
      errors: ["Tệp Word cần có bảng dữ liệu (Table) với hàng đầu tiên là tiêu đề cột tiếng Việt."],
      totalRows: 0,
    };
  }

  let headerError = "";
  for (const table of tables) {
    const rows: string[][] = [];
    for (const row of table[1].matchAll(/<w:tr\b[^>]*>([\s\S]*?)<\/w:tr>/g)) {
      const cells = [...row[1].matchAll(/<w:tc\b[^>]*>([\s\S]*?)<\/w:tc>/g)].map((cell) =>
        extractWordCellText(cell[1])
      );
      if (cells.length && cells.some((value) => value !== "")) rows.push(cells);
      if (rows.length > MAX_ROWS + 1) {
        return { records: [], errors: ["Vượt quá giới hạn tối đa 500 dòng dữ liệu mỗi lần nhập."], totalRows: 0 };
      }
    }
    if (rows.length < 2) continue;
    const result = await parseRowsMatrix(rows, fields, modelName);
    if (result.errors.some((error) => error.includes("Không nhận diện được tiêu đề cột"))) {
      headerError = result.errors[0];
      continue;
    }
    return result;
  }
  return {
    records: [],
    errors: [headerError || "Không tìm thấy bảng Word có hàng đầu là tiêu đề cột và ít nhất một hàng dữ liệu."],
    totalRows: 0,
  };
}

function unescapePdfString(raw: string): string {
  return raw
    .replace(/\\n/g, "\n")
    .replace(/\\r/g, "\n")
    .replace(/\\t/g, "\t")
    .replace(/\\\(/g, "(")
    .replace(/\\\)/g, ")")
    .replace(/\\\\/g, "\\");
}

function extractPdfTextLines(bytes: ArrayBuffer): string[] {
  const buf = Buffer.from(bytes);
  const latin = buf.toString("latin1");
  if (!latin.startsWith("%PDF-")) {
    throw new Error("Tệp không có định dạng PDF hợp lệ.");
  }

  const chunks: string[] = [];
  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let match: RegExpExecArray | null;
  while ((match = streamRegex.exec(latin)) !== null) {
    const rawStr = match[1];
    const startIdx = match.index + match[0].indexOf(rawStr);
    const slice = buf.subarray(startIdx, startIdx + rawStr.length);
    let content = rawStr;
    try {
      const inflated = inflateSync(slice);
      content = inflated.toString("utf8");
    } catch {
      // Stream is not FlateDecode compressed; use raw latin1 content
    }
    if (content.includes("BT") && content.includes("ET")) {
      chunks.push(content);
    }
    if (chunks.length > 60) break;
  }

  const lines: string[] = [];
  for (const chunk of chunks) {
    const btBlocks = chunk.match(/BT[\s\S]*?ET/g) ?? [];
    for (const block of btBlocks) {
      const tokens: string[] = [];
      const litMatches = block.matchAll(/\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*Tj|\[([\s\S]*?)\]\s*TJ/g);
      for (const m of litMatches) {
        if (m[1] !== undefined) {
          tokens.push(unescapePdfString(m[1]));
        } else if (m[2] !== undefined) {
          const parts = [...m[2].matchAll(/\(([^()\\]*(?:\\.[^()\\]*)*)\)/g)].map((p) =>
            unescapePdfString(p[1])
          );
          if (parts.length) tokens.push(parts.join(""));
        }
      }
      const joined = tokens.join("\n").trim();
      if (joined) {
        for (const l of joined.split(/\r?\n/)) {
          const clean = l.trim();
          if (clean) lines.push(clean);
        }
      }
    }
  }
  return lines;
}

async function parsePdfDocument(
  bytes: ArrayBuffer,
  fields: readonly Field[],
  modelName: string
): Promise<ParsedImportResult> {
  const lines = extractPdfTextLines(bytes);
  if (lines.length < 2) {
    return {
      records: [],
      errors: [
        "PDF không có lớp văn bản bảng biểu có thể tách trực tiếp (thường là PDF ảnh quét). Hãy dùng tab 'Ảnh & OCR cục bộ' hoặc sao chép bảng và dán vào tab 'Clipboard'.",
      ],
      totalRows: 0,
    };
  }
  const text = lines.join("\n");
  try {
    const rows = parseDelimited(text, "txt");
    if (rows.length >= 2) {
      return parseRowsMatrix(rows, fields, modelName);
    }
  } catch {
    // Try multi-space tabular split for plain PDF text tables
  }
  const spaceRows = lines
    .map((line) => line.split(/\s{2,}/).map((c) => c.trim()))
    .filter((cols) => cols.length >= 2);
  if (spaceRows.length < 2) {
    return {
      records: [],
      errors: [
        "Không tách được cột bảng từ tệp PDF này. Hãy xuất từ Word/Excel thành .docx/.xlsx hoặc dán nội dung bảng vào tab 'Clipboard'.",
      ],
      totalRows: 0,
    };
  }
  return parseRowsMatrix(spaceRows, fields, modelName);
}

async function parseZipArchive(
  bytes: ArrayBuffer,
  fields: readonly Field[],
  modelName: string
): Promise<ParsedImportResult> {
  const archive = await JSZip.loadAsync(bytes);
  const supportedExts = new Set(["xlsx", "csv", "tsv", "txt", "json", "xml", "docx", "pdf"]);
  const entries = Object.values(archive.files).filter((entry) => {
    if (entry.dir) return false;
    if (entry.name.startsWith("__MACOSX/") || entry.name.split("/").some((p) => p.startsWith("."))) {
      return false;
    }
    const ext = entry.name.split(".").pop()?.toLowerCase() ?? "";
    return supportedExts.has(ext);
  });

  if (!entries.length) {
    return {
      records: [],
      errors: [
        "Tệp ZIP không chứa tệp dữ liệu hợp lệ nào (hỗ trợ .xlsx, .docx, .pdf, .csv, .tsv, .txt, .json, .xml).",
      ],
      totalRows: 0,
    };
  }
  if (entries.length > MAX_ZIP_FILES) {
    return {
      records: [],
      errors: [`Tệp ZIP chứa quá ${MAX_ZIP_FILES} tệp dữ liệu. Hãy tách nhỏ tối đa ${MAX_ZIP_FILES} tệp mỗi lượt.`],
      totalRows: 0,
    };
  }

  const records: Record<string, unknown>[] = [];
  const errors: string[] = [];
  const rowIssues: { rowIndex: number; record: Record<string, string>; error: string }[] = [];
  const headerSet = new Set<string>();
  let totalRows = 0;
  let totalBytes = 0;

  for (const entry of entries) {
    const u8 = await entry.async("uint8array");
    totalBytes += u8.byteLength;
    if (totalBytes > MAX_ZIP_UNCOMPRESSED_BYTES) {
      errors.push("Tổng dung lượng giải nén ZIP vượt quá giới hạn an toàn 8 MB.");
      break;
    }
    const sub = await parseMultiSourceImport(
      entry.name,
      Uint8Array.from(u8).buffer,
      fields,
      modelName
    );
    totalRows += sub.totalRows;
    records.push(...sub.records);
    for (const h of sub.matchedHeaders ?? []) headerSet.add(h);
    errors.push(...sub.errors.map((e) => `[${entry.name}] ${e}`));
    if (sub.rowIssues?.length) {
      rowIssues.push(...sub.rowIssues.map((issue) => ({ ...issue, error: `[${entry.name}] ${issue.error}` })));
    }
    if (totalRows > MAX_ROWS) {
      errors.push("Tổng số dòng dữ liệu trong tệp ZIP vượt quá 500 dòng.");
      break;
    }
  }

  return {
    records,
    errors,
    totalRows,
    matchedHeaders: Array.from(headerSet),
    rowIssues,
  };
}

export async function parseClipboardImport(
  rawText: string,
  fields: readonly Field[],
  modelName: string
): Promise<ParsedImportResult> {
  const trimmed = rawText.replace(/^\uFEFF/, "").trim();
  if (!trimmed) {
    return { records: [], errors: ["Nội dung dán vào đang trống."], totalRows: 0 };
  }
  try {
    if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
      return await parseRowsMatrix(objectRows(JSON.parse(trimmed)), fields, modelName);
    }
    if (trimmed.startsWith("<")) {
      return await parseRowsMatrix(xmlRows(trimmed), fields, modelName);
    }
    const rows = parseDelimited(trimmed, "txt");
    if (rows.length < 2) {
      throw new Error("Cần có hàng đầu tiên là tiêu đề cột tiếng Việt và ít nhất 1 dòng dữ liệu.");
    }
    return await parseRowsMatrix(rows, fields, modelName);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Không đọc được nội dung dán vào.";
    return { records: [], errors: [message], totalRows: 0 };
  }
}

export async function parseMultiSourceImport(
  fileName: string,
  bytes: ArrayBuffer,
  fields: readonly Field[],
  modelName: string
): Promise<ParsedImportResult> {
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  if (!["xlsx", "csv", "tsv", "txt", "json", "xml", "docx", "pdf", "zip"].includes(ext)) {
    let message = `Định dạng .${ext || "không rõ"} chưa hỗ trợ. Dùng XLSX, DOCX, PDF, CSV, TSV, TXT, JSON, XML hoặc ZIP.`;
    if (ext === "xls") {
      message = "Tệp Excel .xls đời cũ chưa hỗ trợ trực tiếp. Hãy mở bằng Excel và lưu lại dưới dạng .xlsx rồi nhập lại.";
    } else if (ext === "doc") {
      message = "Tệp Word .doc đời cũ chưa hỗ trợ trực tiếp. Hãy mở bằng Microsoft Word (hoặc LibreOffice/Google Docs) và lưu lại dưới dạng .docx rồi nhập lại.";
    } else if (["png", "jpg", "jpeg", "webp", "heic"].includes(ext)) {
      message = "Với hình ảnh, hãy dùng tab 'Ảnh & OCR cục bộ' để trích xuất và kiểm tra bảng trước khi lưu (không gửi ảnh dân cư ra dịch vụ ngoài).";
    }
    return {
      records: [],
      errors: [message],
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
  if (ext === "pdf") {
    try {
      return await parsePdfDocument(bytes, fields, modelName);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Không thể đọc tệp PDF.";
      return { records: [], errors: [message], totalRows: 0 };
    }
  }
  if (ext === "zip") {
    try {
      return await parseZipArchive(bytes, fields, modelName);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Không thể giải nén tệp ZIP.";
      return { records: [], errors: [`Tệp ZIP không hợp lệ hoặc bị hỏng: ${message}`], totalRows: 0 };
    }
  }

  try {
    const text = decodeText(bytes);
    if (ext === "json") {
      return parseRowsMatrix(objectRows(JSON.parse(text)), fields, modelName);
    }
    if (ext === "xml") {
      return parseRowsMatrix(xmlRows(text), fields, modelName);
    }
    const rows = parseDelimited(text, ext);
    if (rows.length < 2) {
      throw new Error("Tệp không có hàng dữ liệu sau hàng tiêu đề.");
    }
    return parseRowsMatrix(rows, fields, modelName);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Không thể đọc tệp.";
    return { records: [], errors: [message], totalRows: 0 };
  }
}
