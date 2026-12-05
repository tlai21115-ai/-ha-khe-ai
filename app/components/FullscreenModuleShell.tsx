"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import gsap from "gsap";
import { ThemeToggle } from "@/app/components/ThemeToggle";

export function FullscreenModuleShell({
  eyebrow,
  title,
  closeHref = "/dashboard",
  children,
}: {
  eyebrow: string;
  title: string;
  closeHref?: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    try {
      const reduced =
        typeof window !== "undefined" &&
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduced) return;
      // Animate opacity only on fixed scroll container to avoid iPhone Safari transform/sticky compositing glitches.
      const ctx = gsap.context(() => {
        gsap.fromTo(
          el,
          { opacity: 0 },
          {
            opacity: 1,
            duration: 0.24,
            ease: "power2.out",
            clearProps: "opacity",
          }
        );
      }, el);
      return () => ctx.revert();
    } catch {
      el.style.opacity = "1";
    }
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        router.push(closeHref);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [closeHref, router]);

  return (
    <div ref={stageRef} className="module-fullscreen-stage" role="region" aria-label={title}>
      <header className="mfs-header">
        <div className="mfs-title-wrap">
          <span className="mfs-eyebrow">{eyebrow}</span>
          <strong className="mfs-title">{title}</strong>
        </div>
        <div className="mfs-actions">
          <ThemeToggle />
          <Link
            href={closeHref}
            className="mfs-close-btn"
            aria-label="Đóng phân hệ và quay về Trung tâm điều hành"
            title="Đóng (Esc)"
          >
            <span aria-hidden="true">✕</span>
          </Link>
        </div>
      </header>
      <div className="mfs-body">{children}</div>
    </div>
  );
}
