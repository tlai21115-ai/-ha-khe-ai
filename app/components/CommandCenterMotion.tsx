"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";

export function CommandCenterMotion({ children }: { children: React.ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (reducedMotion) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        ".cc-hero",
        { y: 18, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.52, ease: "power3.out", force3D: true, clearProps: "transform,opacity" }
      );
      gsap.fromTo(
        ".floating-logo",
        { y: 0, rotateY: -4 },
        {
          y: -6,
          rotateY: 4,
          duration: 2.8,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
          force3D: true,
        }
      );
      gsap.fromTo(
        ".motion-orb",
        { y: 0, scale: 1 },
        {
          y: -7,
          scale: 1.03,
          duration: 2.6,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
          force3D: true,
        }
      );
      gsap.fromTo(
        ".cc-widget",
        { y: 16, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.45,
          stagger: 0.07,
          delay: 0.08,
          ease: "power2.out",
          force3D: true,
          clearProps: "transform,opacity",
        }
      );
      gsap.fromTo(
        ".card-3d",
        { y: 18, opacity: 0, rotateX: 5 },
        {
          y: 0,
          opacity: 1,
          rotateX: 0,
          duration: 0.46,
          stagger: 0.035,
          delay: 0.14,
          ease: "power2.out",
          force3D: true,
          clearProps: "transform,opacity",
        }
      );
    }, root);

    const isTouch = window.matchMedia?.("(hover: none)")?.matches;
    if (isTouch) {
      return () => ctx.revert();
    }

    const cards = Array.from(root.querySelectorAll<HTMLElement>(".card-3d"));
    const cleanups = cards.map((card) => {
      const onMove = (e: PointerEvent) => {
        const rect = card.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width;
        const py = (e.clientY - rect.top) / rect.height;
        const rx = (0.5 - py) * 9;
        const ry = (px - 0.5) * 11;
        card.style.setProperty("--rx", `${rx.toFixed(2)}deg`);
        card.style.setProperty("--ry", `${ry.toFixed(2)}deg`);
        card.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
        card.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
      };
      const onLeave = () => {
        card.style.setProperty("--rx", "0deg");
        card.style.setProperty("--ry", "0deg");
      };
      card.addEventListener("pointermove", onMove);
      card.addEventListener("pointerleave", onLeave);
      return () => {
        card.removeEventListener("pointermove", onMove);
        card.removeEventListener("pointerleave", onLeave);
      };
    });

    return () => {
      cleanups.forEach((fn) => fn());
      ctx.revert();
    };
  }, []);

  return (
    <div ref={rootRef} className="cc-root">
      {children}
    </div>
  );
}
