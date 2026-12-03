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
  "#f6d894", // warm champagne gold
  "#e6b667", // antique theatre gold
  "#fff2d6", // starlight ivory
  "#d95b76", // crimson velvet rose
  "#b86b86", // muted plum petal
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
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener("resize", handleResize);

    const particles: SparkleParticle[] = [];
    let lastEmitX = -999;
    let lastEmitY = -999;
    let rafId = 0;
    let lastTime = performance.now();

    const spawnBurst = (cx: number, cy: number, count: number, spread = 24) => {
      const cap = 150;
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
          size: kind === "star" ? 3.5 + Math.random() * 5.2 : 1.6 + Math.random() * 2.4,
          life: 0,
          maxLife: 0.55 + Math.random() * 0.4,
          rotation: Math.random() * Math.PI,
          vr: (Math.random() - 0.5) * 3.2,
          color,
          kind,
        });
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const dx = e.clientX - lastEmitX;
      const dy = e.clientY - lastEmitY;
      if (dx * dx + dy * dy < 36) return;
      lastEmitX = e.clientX;
      lastEmitY = e.clientY;
      spawnBurst(e.clientX, e.clientY, reducedMotion ? 1 : 3, 22);
    };

    const onPointerDown = (e: PointerEvent) => {
      spawnBurst(e.clientX, e.clientY, reducedMotion ? 2 : 7, 32);
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });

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

        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = p.kind === "star" ? 10 : 6;

        const currentSize = p.size * (0.45 + 0.55 * (1 - progress));
        if (p.kind === "star") {
          drawFourPointStar(ctx, p.x, p.y, currentSize, p.rotation);
        } else if (p.kind === "petal") {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.beginPath();
          ctx.ellipse(0, 0, currentSize * 1.15, currentSize * 0.62, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, currentSize, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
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
