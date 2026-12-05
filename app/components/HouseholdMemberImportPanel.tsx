"use client";

import { useCallback } from "react";
import { importHouseholdMembersAction, type ExcelImportResult } from "@/actions";
import { MultiSourceImportStudio } from "@/app/components/MultiSourceImportStudio";

const MEMBER_FIELDS = [
  { key: "fullName", label: "Họ và tên", required: true },
  { key: "birthDate", label: "Ngày sinh" },
  { key: "gender", label: "Giới tính" },
  { key: "relationship", label: "Quan hệ với chủ hộ" },
] as const;

export function HouseholdMemberImportPanel({ householdId }: { householdId: string }) {
  const onRunAction = useCallback(
    (prev: ExcelImportResult | null, formData: FormData) =>
      importHouseholdMembersAction(householdId, prev, formData),
    [householdId]
  );

  return (
    <MultiSourceImportStudio
      summaryLabel="Nhập nhanh thành viên đa nguồn 8.0 (Nhập nhanh nhiều dòng, Excel/Word/PDF/ZIP/OCR/Clipboard)"
      description="Thêm nhanh nhiều thành viên ngay trên bảng hoặc từ tệp Excel, Word (.docx), PDF, CSV, JSON, XML, ZIP. Kiểm tra lỗi, lọc trùng trong hộ, gắn đúng hộ đang mở và hỗ trợ hoàn tác an toàn."
      submitLabel="Xác nhận & Nhập vào hộ này"
      confirmLabel="Xác nhận đã kiểm tra đúng hộ đang mở và thông tin thành viên"
      fields={MEMBER_FIELDS}
      onRunAction={onRunAction}
    />
  );
}
