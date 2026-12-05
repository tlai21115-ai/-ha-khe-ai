"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";

/**
 * Lightweight GPU-friendly 3D holographic AI Orb (Canvas 2D + CSS 3D glass rim).
 * Follows threejs-performance & web-design-guidelines:
 * - Zero heavy WebGL bundle overhead (~4KB)
 * - Automatically pauses on document.hidden, off-screen (IntersectionObserver), or prefers-reduced-motion
 */
export function AiOrb3D() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hostRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = hostRef.current;
    if (!canvas || !host) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = 104;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    const cx = size / 2;
    const cy = size / 2;
    const radius = 36;

    // Generate Fibonacci sphere lattice points for crisp 3D depth
    const points: { x: number; y: number; z: number }[] = [];
    const total = 44;
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < total; i++) {
      const y = 1 - (i / (total - 1)) * 2;
      const r = Math.sqrt(1 - y * y);
      const theta = golden * i;
      points.push({ x: Math.cos(theta) * r, y, z: Math.sin(theta) * r });
    }

    let rafId = 0;
    let visible = true;
    let angleY = 0.4;
    let angleX = 0.25;
    let targetTiltX = 0;
    let targetTiltY = 0;

    const draw = (t: number) => {
      ctx.clearRect(0, 0, size, size);

      // Ambient core aura
      const aura = ctx.createRadialGradient(cx - 8, cy - 10, 4, cx, cy, 48);
      aura.addColorStop(0, "rgba(186, 255, 248, 0.85)");
      aura.addColorStop(0.32, "rgba(14, 165, 233, 0.65)");
      aura.addColorStop(0.7, "rgba(29, 78, 216, 0.55)");
      aura.addColorStop(1, "rgba(7, 22, 44, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(cx, cy, 48, 0, Math.PI * 2);
      ctx.fill();

      // Inner crystal sphere
      const sphereGrad = ctx.createRadialGradient(cx - 12, cy - 14, 3, cx, cy, radius);
      sphereGrad.addColorStop(0, "#e0ffff");
      sphereGrad.addColorStop(0.28, "#38bdf8");
      sphereGrad.addColorStop(0.68, "#1d4ed8");
      sphereGrad.addColorStop(1, "#081730");
      ctx.fillStyle = sphereGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();

      // Rotating 3D orbital energy rings
      const drawRing = (tilt: number, rot: number, color: string) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rot);
        ctx.scale(1, tilt);
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.arc(0, 0, radius + 9, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      };

      drawRing(0.36, -0.45 + Math.sin(t * 0.0007) * 0.14, "rgba(125, 211, 252, 0.72)");
      drawRing(0.34, 0.72 - Math.cos(t * 0.0006) * 0.14, "rgba(167, 243, 208, 0.58)");

      // Projected 3D lattice dots
      const sinY = Math.sin(angleY);
      const cosY = Math.cos(angleY);
      const sinX = Math.sin(angleX);
      const cosX = Math.cos(angleX);

      for (let i = 0; i < points.length; i++) {
        const p = points[i];
        const x1 = p.x * cosY - p.z * sinY;
        const z1 = p.z * cosY + p.x * sinY;
        const y2 = p.y * cosX - z1 * sinX;
        const z2 = z1 * cosX + p.y * sinX;

        if (z2 < -0.15) continue;
        const depth = (z2 + 1) / 2;
        const px = cx + x1 * (radius - 4);
        const py = cy + y2 * (radius - 4);
        const dotR = 0.8 + depth * 1.45;
        ctx.fillStyle = `rgba(224, 252, 255, ${(0.25 + depth * 0.65).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(px, py, dotR, 0, Math.PI * 2);
        ctx.fill();
      }

      // Specular glass crescent highlight
      const glass = ctx.createRadialGradient(cx - 14, cy - 16, 1, cx - 10, cy - 12, 18);
      glass.addColorStop(0, "rgba(255, 255, 255, 0.85)");
      glass.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = glass;
      ctx.beginPath();
      ctx.arc(cx - 10, cy - 12, 18, 0, Math.PI * 2);
      ctx.fill();
    };

    if (reducedMotion) {
      draw(0);
      return;
    }

    const onMove = (e: PointerEvent) => {
      const rect = host.getBoundingClientRect();
      targetTiltY = ((e.clientX - rect.left) / rect.width - 0.5) * 0.7;
      targetTiltX = ((e.clientY - rect.top) / rect.height - 0.5) * 0.7;
    };
    const onLeave = () => {
      targetTiltX = 0;
      targetTiltY = 0;
    };

    const isEco = () => document.documentElement.dataset.eco === "on";
    const tick = (t: number) => {
      if (!visible || document.hidden || isEco()) return;
      angleY += 0.011 + targetTiltY * 0.025;
      angleX += (0.25 + targetTiltX - angleX) * 0.06;
      draw(t);
      rafId = window.requestAnimationFrame(tick);
    };

    const start = () => {
      if (isEco()) {
        draw(0);
        return;
      }
      if (!rafId && visible && !document.hidden) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    const stop = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        visible = entries[0]?.isIntersecting ?? true;
        if (visible) start();
        else stop();
      },
      { threshold: 0.05 }
    );
    observer.observe(host);

    const onVis = () => {
      if (document.hidden || isEco()) stop();
      else start();
    };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("hakhe-smart-ui-change", onVis);
    host.addEventListener("pointermove", onMove);
    host.addEventListener("pointerleave", onLeave);

    start();

    return () => {
      stop();
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("hakhe-smart-ui-change", onVis);
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <Link
      ref={hostRef}
      href="/dashboard/assistant"
      className="motion-orb motion-orb-3d"
      aria-label="Mở Trợ lý AI thông minh Hà Khê 8.0"
    >
      <canvas ref={canvasRef} className="motion-orb-canvas" width={104} height={104} aria-hidden="true" />
      <b className="motion-orb-label">AI</b>
    </Link>
  );
}
