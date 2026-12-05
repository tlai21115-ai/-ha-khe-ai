"use client";

import { useCallback } from "react";
import { importExcelAction, type ExcelImportResult } from "@/actions";
import { modules, type ModuleKey } from "@/lib/modules";
import { MultiSourceImportStudio } from "@/app/components/MultiSourceImportStudio";

export function ExcelImportPanel({ moduleKey }: { moduleKey: string }) {
  const onRunAction = useCallback(
    (prev: ExcelImportResult | null, formData: FormData) =>
      importExcelAction(moduleKey, prev, formData),
    [moduleKey]
  );

  const fields = (modules[moduleKey as ModuleKey]?.fields ?? []).map((f) => ({
    key: f.key,
    label: f.label,
    required: f.required,
  }));

  return (
    <MultiSourceImportStudio
      summaryLabel="Nhập liệu nhanh & đa nguồn 8.0 (Kéo-thả tệp, Nhập nhanh nhiều dòng, Excel/Word/PDF/ZIP/OCR/Clipboard)"
      description="Hỗ trợ nhập nhanh nhiều dòng ngay trên trình duyệt hoặc kéo-thả tệp Excel (.xlsx), Word (.docx), PDF, CSV, TSV, TXT, JSON, XML, ZIP. Tự nhận diện hàng tiêu đề (dòng 1–5), giữ nguyên số 0 đầu SĐT, tách năm sinh từ ngày, sửa lỗi ngay trên bảng và hoàn tác an toàn."
      submitLabel="Xác nhận & Lưu vào hệ thống"
      confirmLabel="Xác nhận dữ liệu đã kiểm tra và cho phép thêm bản ghi mới vào hệ thống"
      templateHref={`/dashboard/${moduleKey}/export?format=xlsx&template=1`}
      fields={fields}
      onRunAction={onRunAction}
    />
  );
}
