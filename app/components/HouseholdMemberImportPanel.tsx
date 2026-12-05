"use client";

import { useCallback } from "react";
import { importHouseholdMembersAction, type ExcelImportResult } from "@/actions";
import { MultiSourceImportStudio } from "@/app/components/MultiSourceImportStudio";

export function HouseholdMemberImportPanel({ householdId }: { householdId: string }) {
  const onRunAction = useCallback(
    (prev: ExcelImportResult | null, formData: FormData) =>
      importHouseholdMembersAction(householdId, prev, formData),
    [householdId]
  );

  return (
    <MultiSourceImportStudio
      summaryLabel="Nhập thành viên đa nguồn 8.0 (Excel, Word .docx, PDF, CSV, JSON, XML, TXT, ZIP, OCR, Clipboard)"
      description="Thành viên được kiểm tra lỗi, lọc trùng với danh sách trong hộ, cho phép chỉnh sửa trực tiếp, gắn đúng hộ đang mở và hỗ trợ hoàn tác an toàn. Tệp .xls cũ cần lưu thành .xlsx; tệp .doc cũ cần lưu thành .docx."
      submitLabel="Xác nhận & Nhập vào hộ này"
      confirmLabel="Xác nhận đã kiểm tra đúng hộ đang mở và thông tin thành viên"
      onRunAction={onRunAction}
    />
  );
}
