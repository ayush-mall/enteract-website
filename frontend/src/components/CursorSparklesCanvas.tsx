"use client";

import { useEffect, useRef } from "react";

interface SparkleParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  rotation: number;
  vr: number;
  color: string;
  kind: "star" | "dot" | "petal";
}

const SPARKLE_COLORS = [
  "#f6d894",
  "#e6b667",
  "#fff2d6",
  "#d95b76",
  "#b86b86",
];

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  rotation: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.beginPath();
  const inner = radius * 0.28;
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    const r = i % 2 === 0 ? radius : inner;
    const px = Math.cos(angle) * r;
    const py = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export default function CursorSparklesCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Skip continuous cursor sparkles on touch-only mobile devices for silky scroll performance
    if (window.matchMedia("(hover: none)").matches) {
      return;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    let dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let width = window.innerWidth;
    let height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const handleResize = () => {
      if (!canvas) return;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    window.addEventListener("resize", handleResize);

    const particles: SparkleParticle[] = [];
    let lastEmitX = -999;
    let lastEmitY = -999;
    let rafId = 0;
    let lastTime = performance.now();

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      ctx.clearRect(0, 0, width, height);

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          particles.splice(i, 1);
          continue;
        }

        const progress = p.life / p.maxLife;
        const alpha = (1 - progress) * (1 - progress * 0.35);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.98;
        p.rotation += p.vr * dt;

        const currentSize = p.size * (0.45 + 0.55 * (1 - progress));
        ctx.fillStyle = p.color;

        if (p.kind === "star") {
          ctx.globalAlpha = alpha * 0.25;
          ctx.beginPath();
          ctx.arc(p.x, p.y, currentSize * 1.45, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = alpha;
          drawFourPointStar(ctx, p.x, p.y, currentSize, p.rotation);
        } else if (p.kind === "petal") {
          ctx.globalAlpha = alpha;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.beginPath();
          ctx.ellipse(
            0,
            0,
            currentSize * 1.15,
            currentSize * 0.62,
            0,
            0,
            Math.PI * 2
          );
          ctx.fill();
          ctx.restore();
        } else {
          ctx.globalAlpha = alpha;
          ctx.beginPath();
          ctx.arc(p.x, p.y, currentSize, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.globalAlpha = 1;
      if (particles.length > 0) {
        rafId = window.requestAnimationFrame(render);
      } else {
        rafId = 0;
      }
    };

    const ensureLoop = () => {
      if (!rafId) {
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(render);
      }
    };

    const spawnBurst = (cx: number, cy: number, count: number, spread = 24) => {
      const cap = 100;
      for (let i = 0; i < count; i++) {
        if (particles.length >= cap) {
          particles.shift();
        }
        const angle = Math.random() * Math.PI * 2;
        const offset = Math.random() * spread;
        const color =
          SPARKLE_COLORS[Math.floor(Math.random() * SPARKLE_COLORS.length)];
        const randKind = Math.random();
        const kind: SparkleParticle["kind"] =
          randKind < 0.52 ? "star" : randKind < 0.85 ? "dot" : "petal";

        particles.push({
          x: cx + Math.cos(angle) * offset,
          y: cy + Math.sin(angle) * offset,
          vx: (Math.random() - 0.5) * 26,
          vy: 8 + Math.random() * 28,
          size:
            kind === "star"
              ? 3.5 + Math.random() * 4.8
              : 1.6 + Math.random() * 2.2,
          life: 0,
          maxLife: 0.52 + Math.random() * 0.35,
          rotation: Math.random() * Math.PI,
          vr: (Math.random() - 0.5) * 3.0,
          color,
          kind,
        });
      }
      ensureLoop();
    };

    const onPointerMove = (e: PointerEvent) => {
      const dx = e.clientX - lastEmitX;
      const dy = e.clientY - lastEmitY;
      if (dx * dx + dy * dy < 49) return;
      lastEmitX = e.clientX;
      lastEmitY = e.clientY;
      spawnBurst(e.clientX, e.clientY, reducedMotion ? 1 : 3, 22);
    };

    const onPointerDown = (e: PointerEvent) => {
      spawnBurst(e.clientX, e.clientY, reducedMotion ? 2 : 6, 28);
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-30 h-full w-full"
    />
  );
}
