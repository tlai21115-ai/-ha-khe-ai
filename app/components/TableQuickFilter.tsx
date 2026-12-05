"use client";

import { useEffect, useState } from "react";

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/đ/g, "d")
    .trim();
}

export function TableQuickFilter({ tableId }: { tableId: string }) {
  const [query, setQuery] = useState("");
  const [visibleCount, setVisibleCount] = useState<number | null>(null);

  useEffect(() => {
    const table = document.getElementById(tableId);
    if (!table) return;
    const rows = Array.from(table.querySelectorAll<HTMLTableRowElement>("tbody tr[data-row]"));
    const needle = normalize(query);
    let shown = 0;
    for (const row of rows) {
      const hay = normalize(row.textContent ?? "");
      const ok = !needle || hay.includes(needle);
      row.hidden = !ok;
      if (ok) shown++;
    }
    setVisibleCount(needle ? shown : null);
  }, [query, tableId]);

  return (
    <div className="quick-filter-row">
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Lọc nhanh trong bảng (không dấu hoặc có dấu)..."
        aria-label="Lọc nhanh trong bảng"
        className="quick-filter-input"
      />
      {visibleCount !== null && <span className="pill">Khớp {visibleCount} dòng</span>}
    </div>
  );
}
