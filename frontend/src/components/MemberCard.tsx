"use client";

import { useState } from "react";
import { resolveMediaUrl, type Member } from "@/lib/api";

interface MemberCardProps {
  member: Member;
  unitNumber?: number;
}

const YEAR_LABELS: Record<number, string> = {
  2: "02 / SOPHOMORE",
  3: "03 / JUNIOR",
  4: "04 / FINAL YEAR",
};

const DIVISION_TAGS: Record<string, [string, string, string, string]> = {
  acting: ["STAGE PLAY", "MONOACT", "NUKKAD NATAK", "IMPROV"],
  direction: ["STAGE DIRECTION", "BLOCKING", "DRAMATURGY", "ENSEMBLE"],
  "script writing": ["SCREENPLAY", "DIALOGUE", "SATIRE", "STORYBOARD"],
  "nukkad natak": ["STREET THEATRE", "CHORUS", "SOCIAL THEME", "DHOL & VOICE"],
  mime: ["SILENT CRAFT", "MOVEMENT", "EXPRESSION", "STAGE FORM"],
  "stage management": ["BACKSTAGE", "LIGHTING CUES", "PROPS & SET", "PRODUCTION"],
  cinematography: ["SHORT FILM", "AD FILM", "CAMERA", "COLOR & EDIT"],
};

function getTagsForDomain(domain: string): [string, string, string, string] {
  const key = domain.trim().toLowerCase();
  return (
    DIVISION_TAGS[key] || [
      "STAGE PLAY",
      "MONOACT",
      "NUKKAD NATAK",
      "IMPROV",
    ]
  );
}

function CornerBrackets() {
  return (
    <>
      <span className="pointer-events-none absolute top-2.5 left-2.5 h-3 w-3 border-t-2 border-l-2 border-cyan-400/75" />
      <span className="pointer-events-none absolute top-2.5 right-2.5 h-3 w-3 border-t-2 border-r-2 border-cyan-400/75" />
      <span className="pointer-events-none absolute bottom-2.5 left-2.5 h-3 w-3 border-b-2 border-l-2 border-cyan-400/75" />
      <span className="pointer-events-none absolute bottom-2.5 right-2.5 h-3 w-3 border-b-2 border-r-2 border-cyan-400/75" />
    </>
  );
}

function RobotFallbackAvatar() {
  return (
    <svg
      viewBox="0 0 120 120"
      className="h-16 w-16 drop-shadow-[0_4px_14px_rgba(34,211,238,0.35)]"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="robotBody" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f5effa" />
          <stop offset="100%" stopColor="#c9bfd8" />
        </linearGradient>
      </defs>
      <line
        x1="25"
        y1="30"
        x2="25"
        y2="54"
        stroke="#ec4899"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <circle cx="25" cy="27" r="5" fill="#f43f5e" />
      <line
        x1="95"
        y1="30"
        x2="95"
        y2="54"
        stroke="#ec4899"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <circle cx="95" cy="27" r="5" fill="#f43f5e" />
      <rect x="20" y="48" width="10" height="28" rx="5" fill="#e11d48" />
      <rect x="90" y="48" width="10" height="28" rx="5" fill="#e11d48" />
      <rect x="46" y="23" width="28" height="10" rx="5" fill="#fbbf24" />
      <rect x="27" y="30" width="66" height="62" rx="18" fill="url(#robotBody)" />
      <rect x="35" y="44" width="50" height="24" rx="12" fill="#231c42" />
      <rect x="45" y="50" width="8" height="13" rx="4" fill="#38bdf8" />
      <rect x="67" y="50" width="8" height="13" rx="4" fill="#38bdf8" />
      <rect x="51" y="75" width="18" height="7" rx="3.5" fill="#312e59" />
    </svg>
  );
}

function DualTheatreMasks() {
  return (
    <svg
      viewBox="0 0 120 100"
      className="h-16 w-20 drop-shadow-[0_0_16px_rgba(56,189,248,0.4)]"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="comedyMask" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#60d5ff" />
          <stop offset="100%" stopColor="#1e6ef4" />
        </linearGradient>
        <linearGradient id="tragedyMask" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffd452" />
          <stop offset="100%" stopColor="#f59e0b" />
        </linearGradient>
      </defs>
      <path
        d="M16 14 C32 22, 46 22, 60 14 C60 44, 52 62, 38 68 C24 62, 16 44, 16 14 Z"
        fill="url(#comedyMask)"
      />
      <path
        d="M25 32 Q30 27 35 32"
        stroke="#082442"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M41 32 Q46 27 51 32"
        stroke="#082442"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
      <path d="M26 42 Q38 56 50 42 Z" fill="#082442" />

      <path
        d="M54 32 C68 40, 82 40, 96 32 C96 62, 88 80, 75 86 C62 80, 54 62, 54 32 Z"
        fill="url(#tragedyMask)"
      />
      <path
        d="M63 50 Q68 45 73 50"
        stroke="#3f2204"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M79 50 Q84 45 89 50"
        stroke="#3f2204"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M64 68 Q75 56 86 68"
        stroke="#3f2204"
        strokeWidth="4"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function MemberCard({ member, unitNumber = 1 }: MemberCardProps) {
  const [flipped, setFlipped] = useState(false);

  const unitLabel = `UNIT ${String(unitNumber).padStart(3, "0")}`;
  const yearDisplay = YEAR_LABELS[member.year] || `0${member.year} / MEMBER`;
  const tags = getTagsForDomain(member.domain);
  const photoSrc = resolveMediaUrl(member.image_url);

  const supportsHover = () =>
    typeof window !== "undefined" &&
    window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  return (
    <div
      className="group relative h-[322px] w-full max-w-[248px] cursor-pointer select-none"
      style={{ perspective: "1200px" }}
      onMouseEnter={() => {
        if (supportsHover()) setFlipped(true);
      }}
      onMouseLeave={() => {
        if (supportsHover()) setFlipped(false);
      }}
      onClick={() => setFlipped((prev) => !prev)}
      role="button"
      tabIndex={0}
      aria-label={`${member.name} member card, ${yearDisplay}, ${member.domain}. Press or hover to flip.`}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          setFlipped((prev) => !prev);
        }
      }}
    >
      <div
        className="relative h-full w-full transition-transform duration-700 ease-out"
        style={{
          transformStyle: "preserve-3d",
          transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)",
        }}
      >
        {/* =====================================================
            FRONT FACE (Strictly isolated from back face)
           ===================================================== */}
        <div
          className="absolute inset-0 rounded-xl"
          style={{
            backfaceVisibility: "hidden",
            WebkitBackfaceVisibility: "hidden",
            transform: "rotateY(0deg) translateZ(1px)",
            opacity: flipped ? 0 : 1,
            visibility: flipped ? "hidden" : "visible",
            transition: "opacity 0.08s linear 0.19s, visibility 0s linear 0.22s",
            pointerEvents: flipped ? "none" : "auto",
          }}
        >
          <div className="relative flex h-full w-full flex-col justify-between overflow-hidden rounded-xl border border-cyan-400/35 bg-[#06111b] bg-gradient-to-b from-[#071520] via-[#06111b] to-[#040b12] p-3.5 text-white shadow-[0_0_24px_rgba(6,182,212,0.12)]">
            <CornerBrackets />

            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-20"
              style={{
                backgroundImage:
                  "radial-gradient(circle at 50% 18%, rgba(34,211,238,0.28), transparent 55%)",
              }}
            />

            {/* Top Bar */}
            <div className="relative z-10 flex items-center justify-between px-0.5 pt-0.5">
              <span className="text-[10px] font-bold tracking-[0.22em] text-cyan-300">
                ENTERACT
              </span>
              <span className="rounded border border-cyan-400/40 bg-cyan-950/60 px-2 py-0.5 text-[8px] font-semibold tracking-[0.16em] text-cyan-200">
                NIT / DGP
              </span>
            </div>

            {/* Center Identification */}
            <div className="relative z-10 flex flex-col items-center">
              <p className="mb-1.5 text-[8px] font-medium uppercase tracking-[0.28em] text-slate-300/80">
                Member Identification
              </p>

              <div className="relative flex h-24 w-24 items-center justify-center overflow-hidden rounded-lg border border-cyan-400/40 bg-gradient-to-b from-[#0d2233] to-[#07131e] shadow-[inset_0_0_18px_rgba(34,211,238,0.16)]">
                {photoSrc ? (
                  <img
                    src={photoSrc}
                    alt={member.name}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <RobotFallbackAvatar />
                )}
                <span className="absolute right-1 bottom-1 rounded border border-cyan-400/30 bg-[#05101a]/90 px-1 py-0.5 text-[7px] font-bold tracking-[0.12em] text-cyan-300">
                  {unitLabel}
                </span>
              </div>

              <h3 className="mt-2.5 text-center text-base font-extrabold uppercase tracking-[0.1em] text-white">
                {member.name}
              </h3>
              <p className="mt-0.5 text-[8px] font-semibold uppercase tracking-[0.22em] text-cyan-300/90">
                {member.batch ? `BATCH ${member.batch}` : "THE CREATIVE UNIT"}
              </p>
            </div>

            {/* Footer Telemetry */}
            <div className="relative z-10">
              <div className="mb-2 h-px w-full bg-gradient-to-r from-transparent via-cyan-400/45 to-transparent" />
              <div className="grid grid-cols-2 gap-2 px-0.5">
                <div>
                  <p className="text-[7px] uppercase tracking-[0.18em] text-slate-400">
                    Year
                  </p>
                  <p className="mt-0.5 text-[10px] font-bold tracking-wider text-white">
                    {yearDisplay}
                  </p>
                </div>
                <div>
                  <p className="text-[7px] uppercase tracking-[0.18em] text-slate-400">
                    Status
                  </p>
                  <p
                    className={`mt-0.5 text-[10px] font-bold tracking-wider ${
                      member.is_active ? "text-cyan-200" : "text-amber-300"
                    }`}
                  >
                    {member.is_active ? "ACTIVE" : "ARCHIVED"}
                  </p>
                </div>
              </div>

              <div className="mt-2 flex items-center justify-between px-0.5 text-[7px] uppercase tracking-[0.2em] text-slate-400">
                <span>Identity Verified</span>
                <span className="flex h-4 w-4 items-center justify-center rounded border border-cyan-400/50 text-[8px] text-cyan-300">
                  ⬡
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* =====================================================
            BACK FACE (Strictly isolated from front face)
           ===================================================== */}
        <div
          className="absolute inset-0 rounded-xl"
          style={{
            backfaceVisibility: "hidden",
            WebkitBackfaceVisibility: "hidden",
            transform: "rotateY(180deg) translateZ(1px)",
            opacity: flipped ? 1 : 0,
            visibility: flipped ? "visible" : "hidden",
            transition: "opacity 0.08s linear 0.19s, visibility 0s linear 0.22s",
            pointerEvents: flipped ? "auto" : "none",
          }}
        >
          <div className="relative flex h-full w-full flex-col justify-between overflow-hidden rounded-xl border border-cyan-400/45 bg-[#06131e] bg-gradient-to-b from-[#081a28] via-[#06131e] to-[#040c14] p-3.5 text-white shadow-[0_0_26px_rgba(34,211,238,0.18)]">
            <CornerBrackets />

            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-20"
              style={{
                backgroundImage:
                  "radial-gradient(circle at 50% 42%, rgba(56,189,248,0.35), transparent 60%)",
              }}
            />

            {/* Top Bar + Horizontal Divider */}
            <div className="relative z-10">
              <div className="flex items-center justify-between px-0.5 pt-0.5 pb-2">
                <span className="text-[10px] font-bold tracking-[0.2em] text-cyan-300">
                  UNIT PROFILE
                </span>
                <span className="rounded border border-cyan-400/40 bg-cyan-950/60 px-2 py-0.5 text-[8px] font-semibold tracking-[0.14em] text-cyan-200">
                  ACCESS 0{member.year}
                </span>
              </div>
              <div className="h-px w-full bg-gradient-to-r from-transparent via-cyan-400/45 to-transparent" />
            </div>

            {/* Center Specialization & Masks */}
            <div className="relative z-10 flex flex-col items-center text-center">
              <p className="mb-1 text-[8px] font-medium uppercase tracking-[0.24em] text-slate-300/85">
                Specialization Detected
              </p>

              <DualTheatreMasks />

              <h4 className="mt-1.5 text-lg font-extrabold uppercase tracking-[0.14em] text-cyan-300 drop-shadow-[0_0_12px_rgba(34,211,238,0.55)]">
                {member.domain}
              </h4>
              <p className="mt-0.5 text-[8px] font-semibold uppercase tracking-[0.22em] text-slate-300/80">
                Performance Division
              </p>

              {member.description && (
                <p className="mt-1.5 line-clamp-2 max-w-[205px] text-[9px] leading-snug text-slate-300/80">
                  {member.description}
                </p>
              )}
            </div>

            {/* Bottom Technical Tag Grid */}
            <div className="relative z-10 grid grid-cols-2 gap-1.5 pt-1">
              {tags.map((tag) => (
                <div
                  key={tag}
                  className="rounded border border-cyan-400/30 bg-[#071826]/90 px-1.5 py-1 text-center text-[7px] font-semibold uppercase tracking-[0.12em] text-cyan-100/90"
                >
                  {tag}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
