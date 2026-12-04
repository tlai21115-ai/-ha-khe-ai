"use client";

import { useEffect, useState } from "react";

function getVietnamHour(): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    hour12: false,
  }).formatToParts(new Date());
  return Number(parts.find((p) => p.type === "hour")?.value ?? 8);
}

export function SmartGreeting() {
  const [text, setText] = useState("Tinh gọn · Chính xác · Hiện đại · An toàn");

  useEffect(() => {
    const h = getVietnamHour();
    const greet =
      h < 11
        ? "Chào buổi sáng"
        : h < 14
          ? "Chào buổi trưa"
          : h < 18
            ? "Chào buổi chiều"
            : "Chào buổi tối";
    setText(`${greet} · Tinh gọn · Chính xác · Hiện đại · An toàn`);
  }, []);

  return (
    <p className="hero-tagline" suppressHydrationWarning>
      {text}
    </p>
  );
}
