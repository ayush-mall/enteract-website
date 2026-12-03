"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { WorldPhase } from "@/components/HallOfFame3DWorld";
import {
  fetchPublicHallOfFame,
  getPublicAssetPath,
  type HallOfFameEntry,
} from "@/lib/api";

const HallOfFame3DWorld = dynamic(
  () => import("@/components/HallOfFame3DWorld"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center rounded-2xl border border-[#C59A60]/25 bg-[#09080c]">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-[#C59A60] border-t-transparent" />
          <p className="mt-4 text-xs uppercase tracking-[0.26em] text-[#C59A60]">
            Preparing 3D Hall of Fame...
          </p>
        </div>
      </div>
    ),
  }
);

function getImageSource(imageUrl: string): string {
  if (!imageUrl) return "";
  if (imageUrl.startsWith("/uploads/")) {
    const apiBase =
      process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
    return `${apiBase}${imageUrl}`;
  }
  return imageUrl.startsWith("/") ? getPublicAssetPath(imageUrl) : imageUrl;
}

export default function HallOfFamePage() {
  const [phase, setPhase] = useState<WorldPhase>("gate");
  const [entries, setEntries] = useState<HallOfFameEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedEntry, setSelectedEntry] = useState<HallOfFameEntry | null>(
    null
  );

  // Preload existing Hall of Fame entries when the page mounts so the 3 walls are populated
  useEffect(() => {
    let active = true;
    fetchPublicHallOfFame()
      .then((records) => {
        if (active) setEntries(records);
      })
      .catch(() => {
        // Error surfaced cleanly if user clicks Open the Gates while backend is offline
      });
    return () => {
      active = false;
    };
  }, []);

  const handleOpenGates = useCallback(async () => {
    setError(null);
    if (entries.length === 0) {
      setLoading(true);
      try {
        const freshRecords = await fetchPublicHallOfFame();
        setEntries(freshRecords);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Could not load Hall of Fame records from FastAPI."
        );
        setLoading(false);
        return;
      }
      setLoading(false);
    }
    setPhase("opening");
  }, [entries]);

  const handleGateOpened = useCallback(() => {
    setPhase("room");
  }, []);

  const handleExitWorld = useCallback(() => {
    setSelectedEntry(null);
    setPhase("gate");
  }, []);

  return (
    <main className="relative flex min-h-screen flex-col bg-[#08070b] pt-20 text-[#F1E7D8]">
      {/* 3D World Container */}
      <div className="relative flex w-full flex-1 flex-col p-0">
        <div className="relative h-[calc(100dvh-5rem)] min-h-[540px] w-full">
          <HallOfFame3DWorld
            entries={entries}
            phase={phase}
            onGateOpened={handleGateOpened}
            onExitWorld={handleExitWorld}
            onSelectEntry={(entry) => setSelectedEntry(entry)}
            modalOpen={Boolean(selectedEntry)}
          />

          {/* Gate Entrance Overlay (Sits over the closed 3D golden double gates) */}
          <AnimatePresence>
            {phase === "gate" && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.5 }}
                className="absolute inset-0 z-20 flex flex-col items-center justify-center rounded-2xl bg-gradient-to-b from-[#08070b]/60 via-[#08070b]/35 to-[#08070b]/85 px-6 text-center backdrop-blur-[2px]"
              >
                <p className="rounded-full border border-[#C59A60]/45 bg-[#161015]/85 px-4 py-1.5 text-[10px] font-semibold uppercase tracking-[0.38em] text-[#C59A60]">
                  ENTERACT HALL OF FAME
                </p>

                <h1 className="mt-5 font-display text-4xl font-extrabold tracking-wide text-[#F6EBDA] drop-shadow-[0_10px_28px_rgba(0,0,0,0.9)] sm:text-6xl">
                  Enteract Hall of Fame
                </h1>

                <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#E3D5C3]/90 sm:text-base">
                  Step through the golden theatre gates into ENTERACT&apos;s
                  stories, performances, and festival honors.
                </p>

                <div className="mt-7 flex flex-wrap justify-center gap-3 text-[11px] text-[#D8C5AE]">
                  <span className="rounded-full border border-[#C59A60]/30 bg-black/65 px-3.5 py-1.5">
                    <strong className="text-[#C59A60]">W A S D</strong> Move in
                    all directions
                  </span>
                  <span className="rounded-full border border-[#C59A60]/30 bg-black/65 px-3.5 py-1.5">
                    <strong className="text-[#C59A60]">Mouse / Arrows</strong>{" "}
                    Rotate 360°
                  </span>
                  <span className="rounded-full border border-[#C59A60]/30 bg-black/65 px-3.5 py-1.5">
                    <strong className="text-[#C59A60]">ESC</strong> Exit 3D
                    World
                  </span>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="mt-5 max-w-md rounded-xl border border-rose-400/40 bg-rose-950/70 px-4 py-2.5 text-xs text-rose-200"
                  >
                    {error}
                  </div>
                )}

                <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleOpenGates}
                    className="rounded-full bg-[#72252B] px-8 py-3.5 text-xs font-bold uppercase tracking-[0.22em] text-[#F1E7D8] shadow-[0_0_36px_rgba(197,154,96,0.3)] ring-1 ring-[#C59A60]/70 transition duration-300 hover:-translate-y-0.5 hover:bg-[#8c2c34] disabled:cursor-wait disabled:opacity-70"
                  >
                    {loading
                      ? "Unlocking the Gates..."
                      : "✦ Open the Gates & Enter"}
                  </button>
                </div>

                <Link
                  href="/home"
                  className="mt-5 text-[11px] uppercase tracking-[0.24em] text-[#A7A09A] transition hover:text-[#F1E7D8]"
                >
                  Return to Stage Home
                </Link>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Gate Opening Message */}
          <AnimatePresence>
            {phase === "opening" && (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="pointer-events-none absolute inset-x-0 bottom-10 z-20 flex justify-center"
              >
                <div className="rounded-full border border-[#C59A60]/50 bg-black/75 px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.3em] text-[#F1E7D8] backdrop-blur-md">
                  Entering the Hall of Fame…
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Close-Up Exhibit Inspection Lightbox */}
      <AnimatePresence>
        {selectedEntry && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedEntry(null)}
            className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/85 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 16 }}
              onClick={(e) => e.stopPropagation()}
              className="my-8 w-full max-w-2xl overflow-hidden rounded-2xl border border-[#C59A60]/50 bg-[#141016] text-[#F1E7D8] shadow-2xl"
            >
              <div className="relative aspect-[16/10] w-full bg-[#0b090d]">
                {selectedEntry.image_url ? (
                  <img
                    src={getImageSource(selectedEntry.image_url)}
                    alt={`${selectedEntry.title} at ${selectedEntry.place}`}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#4b0c14] via-[#191118] to-[#0c0a0f]">
                    <span className="text-6xl">🎭</span>
                    <span className="mt-3 text-xs uppercase tracking-[0.28em] text-[#C59A60]">
                      {selectedEntry.position}
                    </span>
                  </div>
                )}
              </div>

              <div className="p-6 sm:p-8">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.26em] text-[#C59A60]">
                      {selectedEntry.year} · {selectedEntry.position}
                    </p>
                    <h2 className="mt-2 font-display text-3xl font-bold text-[#F5EAD7]">
                      {selectedEntry.title}
                    </h2>
                    <p className="mt-1 text-sm font-medium text-[#D6C5B2]">
                      📍 {selectedEntry.place}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedEntry(null)}
                    className="rounded-full border border-white/20 px-3.5 py-1.5 text-xs text-[#A7A09A] hover:text-white"
                  >
                    ✕ Close
                  </button>
                </div>

                {selectedEntry.description && (
                  <p className="mt-5 whitespace-pre-line text-sm leading-relaxed text-[#E3D8CA]/85">
                    {selectedEntry.description}
                  </p>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
