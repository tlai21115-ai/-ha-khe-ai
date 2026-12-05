"use client";

import { useCallback } from "react";
import { importExcelAction, type ExcelImportResult } from "@/actions";
import { MultiSourceImportStudio } from "@/app/components/MultiSourceImportStudio";

export function ExcelImportPanel({ moduleKey }: { moduleKey: string }) {
  const onRunAction = useCallback(
    (prev: ExcelImportResult | null, formData: FormData) =>
      importExcelAction(moduleKey, prev, formData),
    [moduleKey]
  );

  return (
    <MultiSourceImportStudio
      summaryLabel="Nhập dữ liệu đa nguồn 8.0 (Excel, Word .docx, PDF, CSV, JSON, XML, TXT, ZIP, OCR, Drive, Clipboard)"
      description="Hỗ trợ nhập từ nhiều định dạng bảng biểu, nhận diện cột tiếng Việt, lọc trùng trực tiếp với CSDL, sửa trực tiếp trên bảng xem trước và hoàn tác an toàn. Tệp .xls cũ cần lưu thành .xlsx; tệp .doc cũ cần lưu thành .docx."
      submitLabel="Xác nhận & Lưu vào hệ thống"
      confirmLabel="Xác nhận dữ liệu đã kiểm tra và cho phép thêm bản ghi mới vào hệ thống"
      templateHref={`/dashboard/${moduleKey}/export?format=xlsx&template=1`}
      onRunAction={onRunAction}
    />
  );
}
