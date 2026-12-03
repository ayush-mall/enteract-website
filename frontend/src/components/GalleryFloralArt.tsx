import React from "react";

/**
 * Hand-crafted dark botanical theatre floral compositions:
 * deep burgundy night roses, plum buds, muted absinthe leaves, and gold vines.
 */
export function FloralCornerSpray({
  className = "",
  mirrorX = false,
  mirrorY = false,
}: {
  className?: string;
  mirrorX?: boolean;
  mirrorY?: boolean;
}) {
  const scaleX = mirrorX ? -1 : 1;
  const scaleY = mirrorY ? -1 : 1;

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 220 220"
      fill="none"
      className={className}
      style={{ transform: `scale(${scaleX}, ${scaleY})` }}
    >
      <defs>
        <radialGradient id="roseDeep" cx="42%" cy="38%" r="65%">
          <stop offset="0%" stopColor="#b9324b" />
          <stop offset="55%" stopColor="#6b1122" />
          <stop offset="100%" stopColor="#2c060e" />
        </radialGradient>
        <radialGradient id="rosePlum" cx="40%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#943451" />
          <stop offset="60%" stopColor="#4f1428" />
          <stop offset="100%" stopColor="#1e0710" />
        </radialGradient>
        <linearGradient id="darkLeaf" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#2f5a4a" />
          <stop offset="65%" stopColor="#19352c" />
          <stop offset="100%" stopColor="#0c1c17" />
        </linearGradient>
        <linearGradient id="goldVine" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#f0cf8c" />
          <stop offset="60%" stopColor="#c59a60" />
          <stop offset="100%" stopColor="#745326" />
        </linearGradient>
      </defs>

      {/* Flowing antique gold tendrils */}
      <path
        d="M14 196 C26 140, 48 92, 98 54 C128 32, 166 20, 206 14"
        stroke="url(#goldVine)"
        strokeWidth="1.4"
        strokeOpacity="0.68"
      />
      <path
        d="M24 148 C44 128, 76 116, 108 118"
        stroke="url(#goldVine)"
        strokeWidth="1.1"
        strokeOpacity="0.52"
      />
      <path
        d="M74 68 C88 46, 114 34, 146 38"
        stroke="url(#goldVine)"
        strokeWidth="1.1"
        strokeOpacity="0.5"
      />

      {/* Shadowed botanical leaves */}
      <path
        d="M16 122 C2 96, 14 70, 42 74 C44 98, 34 116, 16 122 Z"
        fill="url(#darkLeaf)"
        stroke="#4f7c6b"
        strokeWidth="0.6"
        strokeOpacity="0.45"
      />
      <path
        d="M84 42 C82 16, 106 8, 128 24 C118 42, 100 48, 84 42 Z"
        fill="url(#darkLeaf)"
        stroke="#4f7c6b"
        strokeWidth="0.6"
        strokeOpacity="0.45"
      />
      <path
        d="M132 32 C152 10, 178 14, 184 34 C166 44, 146 42, 132 32 Z"
        fill="url(#darkLeaf)"
        stroke="#d4af37"
        strokeWidth="0.5"
        strokeOpacity="0.35"
      />
      <path
        d="M36 164 C16 160, 12 184, 30 198 C46 186, 48 172, 36 164 Z"
        fill="url(#darkLeaf)"
        stroke="#4f7c6b"
        strokeWidth="0.6"
        strokeOpacity="0.4"
      />
      <path
        d="M84 96 C106 94, 124 108, 118 128 C98 126, 86 112, 84 96 Z"
        fill="url(#darkLeaf)"
        stroke="#c59a60"
        strokeWidth="0.55"
        strokeOpacity="0.38"
      />

      {/* Primary deep crimson night-rose */}
      <g transform="translate(52, 62)">
        <circle r="27" fill="url(#roseDeep)" />
        <path
          d="M-20 -4 C-22 -20, 4 -26, 18 -14 C24 -4, 16 18, 2 21 C-14 22, -22 10, -20 -4 Z"
          fill="url(#roseDeep)"
          stroke="#e89aaa"
          strokeWidth="0.55"
          strokeOpacity="0.32"
        />
        <path
          d="M-11 -6 C-8 -16, 8 -14, 11 -3 C12 7, 1 13, -7 9 C-13 5, -13 -1, -11 -6 Z"
          fill="#4a0916"
          stroke="#f0c896"
          strokeWidth="0.6"
          strokeOpacity="0.45"
        />
        <path
          d="M-4 -2 C-2 -8, 6 -6, 5 1 C4 6, -4 5, -4 -2 Z"
          fill="#c94b63"
          fillOpacity="0.82"
        />
      </g>

      {/* Secondary plum peony */}
      <g transform="translate(30, 112)">
        <circle r="17" fill="url(#rosePlum)" />
        <path
          d="M-11 -3 C-10 -12, 5 -14, 11 -5 C13 4, 3 12, -6 9 C-12 6, -12 1, -11 -3 Z"
          fill="#621830"
          stroke="#d4af37"
          strokeWidth="0.5"
          strokeOpacity="0.4"
        />
        <circle r="4" fill="#b44f6b" fillOpacity="0.85" />
      </g>

      {/* Accent rosebud + golden pollen dots */}
      <g transform="translate(106, 36)">
        <circle r="12" fill="url(#roseDeep)" />
        <path
          d="M-7 -2 C-5 -8, 5 -8, 7 -1 C7 5, -1 8, -5 5 Z"
          fill="#8c2338"
          stroke="#e8c382"
          strokeWidth="0.45"
          strokeOpacity="0.5"
        />
      </g>

      <circle cx="150" cy="24" r="2.2" fill="#e8c382" fillOpacity="0.75" />
      <circle cx="172" cy="18" r="1.6" fill="#d4af37" fillOpacity="0.65" />
      <circle cx="78" cy="116" r="2" fill="#e8c382" fillOpacity="0.7" />
      <circle cx="22" cy="154" r="1.7" fill="#d4af37" fillOpacity="0.6" />
      <circle cx="94" cy="74" r="1.5" fill="#f3dcb2" fillOpacity="0.7" />
    </svg>
  );
}

export function BotanicalDivider({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`flex items-center justify-center gap-4 ${className}`}
    >
      <div className="h-px flex-1 bg-gradient-to-r from-transparent via-[#c59a60]/45 to-[#8f1f34]/65" />
      <svg viewBox="0 0 120 34" className="h-7 w-28 shrink-0" fill="none">
        <path
          d="M6 17 C24 17, 34 8, 46 17 M114 17 C96 17, 86 8, 74 17"
          stroke="#c59a60"
          strokeWidth="1.1"
          strokeOpacity="0.75"
        />
        <path
          d="M36 17 C28 9, 20 11, 18 17 C24 23, 30 23, 36 17 Z"
          fill="#1b3b30"
          stroke="#c59a60"
          strokeWidth="0.6"
          strokeOpacity="0.55"
        />
        <path
          d="M84 17 C92 9, 100 11, 102 17 C96 23, 90 23, 84 17 Z"
          fill="#1b3b30"
          stroke="#c59a60"
          strokeWidth="0.6"
          strokeOpacity="0.55"
        />
        <circle cx="60" cy="17" r="9" fill="#6b1122" stroke="#d8b373" strokeWidth="0.8" />
        <path
          d="M55 15 C56 10, 64 11, 65 16 C65 21, 57 22, 55 15 Z"
          fill="#9f283f"
        />
        <circle cx="60" cy="17" r="2.2" fill="#f0cf8c" />
      </svg>
      <div className="h-px flex-1 bg-gradient-to-l from-transparent via-[#c59a60]/45 to-[#8f1f34]/65" />
    </div>
  );
}
