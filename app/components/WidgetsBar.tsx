"use client";

import { useCallback, useEffect, useState } from "react";
import { getLunarInfo, type LunarInfo } from "@/app/lib/lunar";

type WeatherState = {
  temp: number | null;
  wind: number | null;
  humidity: number | null;
  code: number | null;
  updatedAt: string;
  offline: boolean;
  placeLabel?: string;
};

const WEATHER_CACHE_KEY = "hakhe-weather-cache-v2";
const DEFAULT_COORDS = { lat: 21.0285, lon: 105.8542, label: "Bắc Đồng Quan" };

function weatherLabel(code: number | null): { text: string; icon: string } {
  if (code === null) return { text: "Chế độ ngoại tuyến", icon: "☁" };
  if (code === 0) return { text: "Trời quang", icon: "☀" };
  if (code <= 3) return { text: "Ít mây / Nắng nhẹ", icon: "⛅" };
  if (code <= 48) return { text: "Có sương mù", icon: "🌫" };
  if (code <= 67) return { text: "Có mưa", icon: "🌧" };
  if (code <= 82) return { text: "Mưa rào", icon: "🌦" };
  return { text: "Dông / Mưa lớn", icon: "⛈" };
}

const WEEKDAYS = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];

function getVietnamDateParts(date: Date) {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    weekday: "short",
    hour12: false,
  });
  const parts = Object.fromEntries(fmt.formatToParts(date).map((p) => [p.type, p.value]));
  const dd = Number(parts.day);
  const mm = Number(parts.month);
  const yy = Number(parts.year);
  const weekdayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  return {
    dd,
    mm,
    yy,
    weekday: WEEKDAYS[weekdayMap[parts.weekday] ?? date.getDay()],
    time: `${parts.hour}:${parts.minute}:${parts.second}`,
    solarDate: `${parts.day}/${parts.month}/${parts.year}`,
  };
}

export function WidgetsBar() {
  const [clock, setClock] = useState(() => getVietnamDateParts(new Date()));
  const [lunar, setLunar] = useState<LunarInfo>(() => {
    const p = getVietnamDateParts(new Date());
    return getLunarInfo(p.dd, p.mm, p.yy);
  });
  const [weather, setWeather] = useState<WeatherState>({
    temp: null,
    wind: null,
    humidity: null,
    code: null,
    updatedAt: "",
    offline: false,
  });
  const [loadingWeather, setLoadingWeather] = useState(false);

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      const parts = getVietnamDateParts(now);
      setClock(parts);
      setLunar((prev) => {
        const next = getLunarInfo(parts.dd, parts.mm, parts.yy);
        if (prev.day === next.day && prev.month === next.month && prev.year === next.year) return prev;
        return next;
      });
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, []);

  const loadWeather = useCallback(
    async (force = false, coords = DEFAULT_COORDS) => {
      if (!force) {
        try {
          const cached = localStorage.getItem(WEATHER_CACHE_KEY);
          if (cached) {
            const parsed = JSON.parse(cached) as WeatherState & { ts: number };
            if (Date.now() - parsed.ts < 15 * 60 * 1000) {
              setWeather(parsed);
              return;
            }
          }
        } catch {}
      }

      setLoadingWeather(true);
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      try {
        const res = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${coords.lat.toFixed(4)}&longitude=${coords.lon.toFixed(4)}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&timezone=Asia%2FHo_Chi_Minh`,
          { signal: controller.signal }
        );
        if (!res.ok) throw new Error("Weather HTTP " + res.status);
        const data = await res.json();
        const cur = data?.current;
        const next: WeatherState = {
          temp: typeof cur?.temperature_2m === "number" ? Math.round(cur.temperature_2m) : null,
          wind: typeof cur?.wind_speed_10m === "number" ? Math.round(cur.wind_speed_10m) : null,
          humidity: typeof cur?.relative_humidity_2m === "number" ? Math.round(cur.relative_humidity_2m) : null,
          code: typeof cur?.weather_code === "number" ? cur.weather_code : null,
          updatedAt: new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }),
          offline: false,
          placeLabel: coords.label,
        };
        setWeather(next);
        try {
          localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify({ ...next, ts: Date.now() }));
        } catch {}
      } catch {
        setWeather((prev) => ({
          ...prev,
          offline: true,
          updatedAt: prev.updatedAt || "Ngoại tuyến",
        }));
      } finally {
        clearTimeout(timeout);
        setLoadingWeather(false);
      }
    },
    []
  );

  const loadGpsWeather = useCallback(() => {
    if (!navigator.geolocation) {
      loadWeather(true, DEFAULT_COORDS);
      return;
    }
    setLoadingWeather(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        loadWeather(true, {
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          label: "Vị trí GPS hiện tại",
        });
      },
      () => {
        loadWeather(true, DEFAULT_COORDS);
      },
      { timeout: 6000, maximumAge: 10 * 60 * 1000 }
    );
  }, [loadWeather]);

  useEffect(() => {
    loadWeather(false);
  }, [loadWeather]);

  const wInfo = weatherLabel(weather.code);

  return (
    <section id="live-widgets" className="widgets-grid" aria-label="Đồng hồ, Lịch vạn niên và Thời tiết">
      <article className="widget-card cc-widget">
        <div className="widget-head">
          <span className="widget-eyebrow">ĐỒNG HỒ TRUNG TÂM</span>
          <span className="widget-chip">GMT+7</span>
        </div>
        <div className="clock-time" suppressHydrationWarning>
          {clock.time}
        </div>
        <div className="widget-sub" suppressHydrationWarning>
          {clock.weekday}, ngày {clock.solarDate} (Dương lịch)
        </div>
      </article>

      <article className="widget-card cc-widget">
        <div className="widget-head">
          <span className="widget-eyebrow">LỊCH VẠN NIÊN</span>
          <span className="widget-chip">Năm {lunar.yearCanChi}</span>
        </div>
        <div className="lunar-date" suppressHydrationWarning>
          {String(lunar.day).padStart(2, "0")}/{String(lunar.month).padStart(2, "0")}
          {lunar.leap ? " (Nhuận)" : ""} Âm lịch
        </div>
        <div className="widget-sub" suppressHydrationWarning>
          Ngày {lunar.dayCanChi} · Tháng {lunar.monthCanChi}
        </div>
        <div className="widget-meta" suppressHydrationWarning>
          {lunar.specialDay ? `★ ${lunar.specialDay} · ` : ""}Giờ Hoàng đạo: {lunar.hoangDao}
        </div>
      </article>

      <article className="widget-card cc-widget">
        <div className="widget-head">
          <span className="widget-eyebrow">THỜI TIẾT · HÀ KHÊ</span>
          <div className="widget-actions-inline">
            <button
              type="button"
              className="widget-refresh"
              onClick={loadGpsWeather}
              disabled={loadingWeather}
              title="Cập nhật thời tiết theo vị trí GPS hiện tại (Safari + GPS)"
            >
              GPS
            </button>
            <button
              type="button"
              className="widget-refresh"
              onClick={() => loadWeather(true)}
              disabled={loadingWeather}
              title="Cập nhật thời tiết miễn phí (Open-Meteo)"
            >
              {loadingWeather ? "Đang tải…" : "↻ Cập nhật"}
            </button>
          </div>
        </div>
        <div className="weather-main" aria-live="polite">
          <span className="weather-icon" aria-hidden="true">
            {wInfo.icon}
          </span>
          <span className="weather-temp num-tabular">
            {weather.temp !== null ? `${weather.temp}°C` : "—°C"}
          </span>
          <span className="weather-desc">{wInfo.text}</span>
        </div>
        <div className="widget-sub num-tabular">
          {weather.offline && weather.temp === null
            ? "Không có kết nối tới Open-Meteo (không ảnh hưởng dữ liệu nội bộ)."
            : `${weather.placeLabel || "Bắc Đồng Quan"} · Ẩm ${weather.humidity ?? "—"}% · Gió ${weather.wind ?? "—"} km/h${weather.updatedAt ? ` · ${weather.updatedAt}` : ""}`}
        </div>
      </article>
    </section>
  );
}
