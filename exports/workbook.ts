import ExcelJS from "exceljs";
import type { Field } from "@/lib/modules";

export async function makeWorkbook(title: string, fields: readonly Field[], rows: Record<string, unknown>[]) {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Danh sách", { views: [{state: "frozen", ySplit: 1}] });
  workbook.title = title;
  sheet.columns = fields.map(({key, label}) => ({
    key, header: label, width: Math.min(44, Math.max(18, label.length + 5))
  }));
  for (const record of rows) {
    sheet.addRow(fields.map(field => {
      const value = record[field.key];
      if (value == null) return null;
      if (field.type === "number") return Number(value);
      if (value instanceof Date) return value;
      const text = String(value);
      if (text.length > 32767) throw new RangeError("EXCEL_CELL_LIMIT");
      return text;
    }));
  }
  fields.forEach((field, index) => {
    if (field.type === "date") sheet.getColumn(index + 1).numFmt = "dd/mm/yyyy";
  });
  sheet.getRow(1).font = {bold: true, color: {argb: "FFFFFFFF"}};
  sheet.getRow(1).fill = {type: "pattern", pattern: "solid", fgColor: {argb: "FF176044"}};
  sheet.autoFilter = {from: {row: 1, column: 1}, to: {row: 1, column: fields.length}};
  return new Uint8Array(await workbook.xlsx.writeBuffer());
}
