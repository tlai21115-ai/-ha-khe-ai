"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";

/**
 * GSAP 60fps Command Center Motion Engine.
 * Follows official greensock/gsap-skills (gsap-core, gsap-react, gsap-performance):
 * - Uses gsap.matchMedia() for prefers-reduced-motion & pointer capability
 * - Uses gsap.quickTo() for pointer tilt (no tween churn or layout thrashing)
 * - Animates compositor-only properties (transform & opacity) and reverts cleanly
 */
export function CommandCenterMotion({ children }: { children: React.ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const mm = gsap.matchMedia();
    const tiltCleanups: Array<() => void> = [];

    mm.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.fromTo(
        ".cc-hero",
        { y: 14, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.48,
          ease: "power3.out",
          clearProps: "transform,opacity",
        }
      );

      gsap.fromTo(
        ".floating-logo",
        { y: 0 },
        {
          y: -4,
          duration: 3.0,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
        }
      );

      gsap.fromTo(
        ".cc-widget",
        { y: 14, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.42,
          stagger: 0.06,
          delay: 0.06,
          ease: "power2.out",
          clearProps: "transform,opacity",
        }
      );

      gsap.fromTo(
        ".card-3d",
        { y: 16, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.42,
          stagger: 0.03,
          delay: 0.1,
          ease: "power2.out",
          clearProps: "transform,opacity",
        }
      );
    });

    mm.add("(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine)", () => {
      const cards = Array.from(root.querySelectorAll<HTMLElement>(".card-3d"));
      for (const card of cards) {
        const rxTo = gsap.quickTo(card, "rotationX", { duration: 0.28, ease: "power2.out" });
        const ryTo = gsap.quickTo(card, "rotationY", { duration: 0.28, ease: "power2.out" });

        const onMove = (e: PointerEvent) => {
          const rect = card.getBoundingClientRect();
          const px = (e.clientX - rect.left) / rect.width;
          const py = (e.clientY - rect.top) / rect.height;
          rxTo((0.5 - py) * 8);
          ryTo((px - 0.5) * 10);
          card.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
          card.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
        };

        const onLeave = () => {
          rxTo(0);
          ryTo(0);
        };

        card.addEventListener("pointermove", onMove, { passive: true });
        card.addEventListener("pointerleave", onLeave, { passive: true });
        tiltCleanups.push(() => {
          card.removeEventListener("pointermove", onMove);
          card.removeEventListener("pointerleave", onLeave);
        });
      }
    });

    return () => {
      tiltCleanups.forEach((fn) => fn());
      mm.revert();
    };
  }, []);

  return (
    <div ref={rootRef} className="cc-root">
      {children}
    </div>
  );
}
