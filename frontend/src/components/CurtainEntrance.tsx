"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";

interface CurtainEntranceProps {
  playTrigger: number;
  onOpenStart?: () => void;
  onComplete?: () => void;
}

const PLEAT_COUNT = 10;

export default function CurtainEntrance({
  playTrigger,
  onOpenStart,
  onComplete,
}: CurtainEntranceProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const leftCurtainRef = useRef<HTMLDivElement>(null);
  const rightCurtainRef = useRef<HTMLDivElement>(null);
  const leftEdgeRef = useRef<HTMLDivElement>(null);
  const rightEdgeRef = useRef<HTMLDivElement>(null);
  const valanceRef = useRef<HTMLDivElement>(null);
  const topCueRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const container = containerRef.current;
    const left = leftCurtainRef.current;
    const right = rightCurtainRef.current;
    const leftEdge = leftEdgeRef.current;
    const rightEdge = rightEdgeRef.current;
    const valance = valanceRef.current;
    const topCue = topCueRef.current;

    if (!container || !left || !right || !valance || !topCue) return;

    if (prefersReducedMotion) {
      gsap.set(container, { autoAlpha: 0, pointerEvents: "none" });
      onOpenStart?.();
      onComplete?.();
      return;
    }

    const ctx = gsap.context(() => {
      // Ensure 100% opaque closed state initially
      gsap.set(container, { autoAlpha: 1, pointerEvents: "auto" });
      gsap.set(left, {
        scaleX: 1,
        xPercent: 0,
        skewX: 0,
        transformOrigin: "0% 0%",
      });
      gsap.set(right, {
        scaleX: 1,
        xPercent: 0,
        skewX: 0,
        transformOrigin: "100% 0%",
      });
      gsap.set(valance, { yPercent: 0 });
      gsap.set(topCue, { autoAlpha: 1, y: 0 });
      if (leftEdge && rightEdge) {
        gsap.set([leftEdge, rightEdge], { scaleY: 1, opacity: 1 });
      }

      const tl = gsap.timeline({
        onComplete: () => {
          gsap.set(container, { pointerEvents: "none", autoAlpha: 0 });
          onComplete?.();
        },
      });

      // 1. Brief top cue fade & valance lifts from the top first
      tl.to(topCue, {
        autoAlpha: 0,
        y: -14,
        duration: 0.45,
        delay: 0.25,
        ease: "power2.in",
      })
        .to(
          valance,
          {
            yPercent: -110,
            duration: 1.0,
            ease: "power2.inOut",
          },
          "-=0.25"
        )
        // 2. Left & right curtains physically SQUEEZE (scaleX compresses pleats)
        //    with realistic heavy-velvet bottom inertia (top rail draws first, hem follows)
        .to(
          left,
          {
            scaleX: 0.24,
            skewX: 2.8,
            duration: 1.25,
            ease: "power2.inOut",
          },
          "-=0.75"
        )
        .to(
          right,
          {
            scaleX: 0.24,
            skewX: -2.8,
            duration: 1.25,
            ease: "power2.inOut",
          },
          "<"
        )
        // 3. Relax fabric sway & draw squeezed curtains cleanly out to the wings
        .addLabel("curtain-open")
        .call(onOpenStart ?? (() => {}), [], "curtain-open-=0.15")
        .to(
          left,
          {
            xPercent: -108,
            scaleX: 0.16,
            skewX: 0,
            duration: 0.9,
            ease: "power3.in",
          },
          "curtain-open-=0.15"
        )
        .to(
          right,
          {
            xPercent: 108,
            scaleX: 0.16,
            skewX: 0,
            duration: 0.9,
            ease: "power3.in",
          },
          "<"
        );
    }, containerRef);

    return () => ctx.revert();
  }, [playTrigger, onOpenStart, onComplete]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="fixed inset-0 z-50 overflow-hidden bg-transparent"
    >
      {/* =========================================================
          LEFT CURTAIN HALF (100% opaque multi-pleat velvet fabric)
         ========================================================= */}
      <div
        ref={leftCurtainRef}
        className="curtain-panel-opaque absolute top-0 left-0 flex h-full w-[51.5%] overflow-hidden shadow-[16px_0_45px_rgba(0,0,0,0.9)]"
      >
        {Array.from({ length: PLEAT_COUNT }).map((_, idx) => (
          <div
            key={`left-pleat-${idx}`}
            className="curtain-pleat-fold relative h-full flex-1"
          />
        ))}
        {/* Inner seam shadow & antique gold trim */}
        <div
          ref={leftEdgeRef}
          className="pointer-events-none absolute top-0 right-0 h-full w-3 bg-gradient-to-l from-[#120204] via-[#4a080f] to-transparent"
        />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-3 bg-gradient-to-t from-[#C59A60]/70 via-[#8d6735]/40 to-transparent" />
      </div>

      {/* =========================================================
          RIGHT CURTAIN HALF (100% opaque multi-pleat velvet fabric)
         ========================================================= */}
      <div
        ref={rightCurtainRef}
        className="curtain-panel-opaque absolute top-0 right-0 flex h-full w-[51.5%] overflow-hidden shadow-[-16px_0_45px_rgba(0,0,0,0.9)]"
      >
        {Array.from({ length: PLEAT_COUNT }).map((_, idx) => (
          <div
            key={`right-pleat-${idx}`}
            className="curtain-pleat-fold relative h-full flex-1"
          />
        ))}
        {/* Inner seam shadow & antique gold trim */}
        <div
          ref={rightEdgeRef}
          className="pointer-events-none absolute top-0 left-0 h-full w-3 bg-gradient-to-r from-[#120204] via-[#4a080f] to-transparent"
        />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-3 bg-gradient-to-t from-[#C59A60]/70 via-[#8d6735]/40 to-transparent" />
      </div>

      {/* =========================================================
          TOP PELMET / VALANCE (100% opaque, lifts from the top)
         ========================================================= */}
      <div
        ref={valanceRef}
        className="curtain-valance-opaque absolute top-0 left-0 right-0 z-20 flex h-20 items-end justify-center pb-2 shadow-[0_14px_38px_rgba(0,0,0,0.85)] sm:h-24"
      >
        <div
          ref={topCueRef}
          className="flex items-center gap-3 rounded-full border border-[#C59A60]/60 bg-[#140305] px-5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.32em] text-[#F1E7D8] shadow-lg"
        >
          <span>🎭</span>
          <span>ENTERACT · NIT Durgapur</span>
        </div>
      </div>
    </div>
  );
}
