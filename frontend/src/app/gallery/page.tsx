"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import CursorSparklesCanvas from "@/components/CursorSparklesCanvas";
import GalleryCollageFrame, {
  GalleryLightbox,
} from "@/components/GalleryCollageFrame";
import {
  BotanicalDivider,
  FloralCornerSpray,
} from "@/components/GalleryFloralArt";
import { fetchPublicGallery, type GalleryItem } from "@/lib/api";

type GroupMode = "year" | "venue" | "title";

export default function GalleryPage() {
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [groupMode, setGroupMode] = useState<GroupMode>("year");
  const [selectedYear, setSelectedYear] = useState<string>("all");
  const [searchTerm, setSearchTerm] = useState<string>("");

  const [lightboxState, setLightboxState] = useState<{
    item: GalleryItem;
    photoIndex: number;
  } | null>(null);

  const loadGallery = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await fetchPublicGallery());
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load the stage gallery."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadGallery();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadGallery]);

  const uniqueYears = useMemo(() => {
    const set = new Set<string>();
    items.forEach((item) => {
      if (item.year.trim()) set.add(item.year.trim());
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return items.filter((item) => {
      if (selectedYear !== "all" && item.year.trim() !== selectedYear) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.performance_type.toLowerCase().includes(q) ||
        item.venue.toLowerCase().includes(q) ||
        item.year.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    });
  }, [items, searchTerm, selectedYear]);

  const groupedSections = useMemo(() => {
    const map = new Map<string, GalleryItem[]>();
    filteredItems.forEach((item) => {
      const key =
        groupMode === "year"
          ? item.year.trim() || "Undated Season"
          : groupMode === "venue"
            ? item.venue.trim() || "Club Stage"
            : item.title.trim() || "Featured Production";
      const list = map.get(key) ?? [];
      list.push(item);
      map.set(key, list);
    });

    const entries = Array.from(map.entries());
    if (groupMode === "year") {
      entries.sort((a, b) => b[0].localeCompare(a[0]));
    } else {
      entries.sort((a, b) => a[0].localeCompare(b[0]));
    }
    return entries;
  }, [filteredItems, groupMode]);

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#07050a] pt-28 pb-28 text-[#f4eadc]">
      {/* Moving-Cursor Localized Sparkles */}
      <CursorSparklesCanvas />

      {/* Deep Dark Botanical & Velvet Ambient Wash */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0"
        style={{
          backgroundImage:
            "radial-gradient(ellipse 60% 45% at 15% 12%, rgba(110, 20, 35, 0.25), transparent 68%), radial-gradient(ellipse 55% 48% at 88% 22%, rgba(27, 56, 46, 0.24), transparent 68%), radial-gradient(ellipse 70% 50% at 50% 85%, rgba(92, 18, 36, 0.18), transparent 72%)",
        }}
      />

      {/* Top Botanical Floral Garland Corners */}
      <FloralCornerSpray className="pointer-events-none top-16 -left-4 absolute z-10 h-40 w-40 opacity-65 sm:h-52 sm:w-52" />
      <FloralCornerSpray
        mirrorX
        className="pointer-events-none top-16 -right-4 absolute z-10 h-40 w-40 opacity-65 sm:h-52 sm:w-52"
      />

      <div className="relative z-10 mx-auto max-w-7xl px-5 sm:px-8">
        {/* Dramatic Editorial Botanical Theatre Header */}
        <header className="relative overflow-hidden rounded-3xl border border-[#d4af37]/30 bg-gradient-to-b from-[#170912]/90 via-[#0e070e]/90 to-[#08050a]/95 px-6 py-12 text-center shadow-[0_28px_80px_rgba(0,0,0,0.75)] sm:px-12 sm:py-16">
          <FloralCornerSpray className="pointer-events-none -top-4 -left-4 absolute h-32 w-32 opacity-80 sm:h-40 sm:w-40" />
          <FloralCornerSpray
            mirrorX
            mirrorY
            className="pointer-events-none -right-4 -bottom-4 absolute h-32 w-32 opacity-75 sm:h-40 sm:w-40"
          />

          <p className="font-gallery-script text-3xl text-[#e8c382] sm:text-4xl">
            Moments Etched in Spotlight
          </p>

          <h1 className="mt-2 font-gallery-serif text-5xl font-bold tracking-[0.06em] text-[#f6ede0] drop-shadow-[0_10px_28px_rgba(0,0,0,0.85)] sm:text-7xl">
            The Stage Gallery
          </h1>

          <p className="mx-auto mt-4 max-w-2xl font-gallery-serif text-lg italic leading-relaxed text-[#d7c5ab] sm:text-xl">
            Nukkad Natak streets, midnight rehearsals, proscenium plays, and
            backstage memories—framed in dark velvet &amp; midnight roses across
            the years of ENTERACT.
          </p>

          <BotanicalDivider className="mx-auto mt-7 max-w-lg" />

        </header>

        {/* Grouping, Search & Year Filter Toolbar */}
        <section className="mt-8 rounded-2xl border border-[#c59a60]/25 bg-[#10090f]/95 p-4 sm:p-5">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            {/* Search by Title / Venue / Performance Type / Year */}
            <div className="relative flex-1 md:max-w-md">
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search title, venue, Nukkad Natak, Stage Play, year..."
                className="w-full rounded-full border border-[#d4af37]/30 bg-[#08050a] px-5 py-2.5 text-sm text-[#f4eadc] placeholder:text-[#9c8c7c] focus:border-[#f0cf8c] focus:outline-none"
              />
            </div>

            {/* Group By Switcher (Year / Place-Venue / Title) */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 font-gallery-plaque text-[10px] uppercase tracking-[0.22em] text-[#c59a60]">
                Arrange By:
              </span>
              {(
                [
                  { id: "year", label: "Year" },
                  { id: "venue", label: "Venue / Place" },
                  { id: "title", label: "Title" },
                ] as const
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setGroupMode(mode.id)}
                  className={`rounded-full px-4 py-1.5 font-gallery-plaque text-[11px] font-semibold uppercase tracking-[0.16em] transition ${
                    groupMode === mode.id
                      ? "border border-[#f2cf84] bg-gradient-to-r from-[#5e1422] to-[#3c0c18] text-[#f8e9d2] shadow-[0_0_20px_rgba(143,31,52,0.45)]"
                      : "border border-white/15 bg-[#150c13] text-[#cbbca8] hover:border-[#c59a60]/50 hover:text-white"
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>
          </div>

          {/* Year Filter Pills */}
          {uniqueYears.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#c59a60]/15 pt-4">
              <button
                type="button"
                onClick={() => setSelectedYear("all")}
                className={`rounded-full px-3.5 py-1 text-xs font-semibold uppercase tracking-[0.16em] transition ${
                  selectedYear === "all"
                    ? "bg-[#d4af37] text-[#140a0e]"
                    : "border border-[#c59a60]/25 bg-[#170c14] text-[#d7c5ab] hover:border-[#d4af37]/60"
                }`}
              >
                All Years
              </button>
              {uniqueYears.map((yr) => (
                <button
                  key={yr}
                  type="button"
                  onClick={() => setSelectedYear(yr)}
                  className={`rounded-full px-3.5 py-1 text-xs font-semibold uppercase tracking-[0.16em] transition ${
                    selectedYear === yr
                      ? "bg-[#d4af37] text-[#140a0e]"
                      : "border border-[#c59a60]/25 bg-[#170c14] text-[#d7c5ab] hover:border-[#d4af37]/60"
                  }`}
                >
                  {yr}
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Silent Skeleton Frames While Hydrating */}
        {loading && (
          <div className="mt-14 grid gap-8 md:grid-cols-2">
            {Array.from({ length: 2 }).map((_, idx) => (
              <div
                key={`gallery-skel-${idx}`}
                className="h-96 animate-pulse rounded-2xl border border-[#c59a60]/20 bg-[#120911]/85"
              />
            ))}
          </div>
        )}

        {!loading && error && (
          <div className="mt-10 rounded-2xl border border-[#c59a60]/30 bg-[#120911] p-8 text-center">
            <p className="font-gallery-serif text-2xl font-bold text-[#f6ede0]">
              Gallery archive is temporarily unavailable.
            </p>
            <button
              type="button"
              onClick={loadGallery}
              className="mt-4 rounded-full border border-[#d4af37]/45 bg-[#2a0c15] px-5 py-2 font-gallery-plaque text-xs uppercase tracking-[0.18em] text-[#f0cf8c] transition hover:bg-[#5e1422]"
            >
              Try Again
            </button>
          </div>
        )}

        {!loading && !error && groupedSections.length === 0 && (
          <div className="mt-10 rounded-3xl border border-[#c59a60]/25 bg-[#120911]/85 p-14 text-center">
            <p className="font-gallery-script text-4xl text-[#e8c382]">
              An Empty Stage Awaits
            </p>
            <p className="mt-2 font-gallery-serif text-xl text-[#d7c5ab]">
              No matching gallery frames found. Try clearing your filter or
              publish new collages from the Admin Studio.
            </p>
          </div>
        )}

        {/* Grouped Dark Botanical Sections */}
        {!loading && !error && groupedSections.length > 0 && (
          <div className="mt-14 space-y-20">
            {groupedSections.map(([groupLabel, groupItems], secIdx) => {
              return (
                <section key={groupLabel} className="relative">
                  {/* Chapter Banner */}
                  <div className="mb-8 flex flex-col justify-between gap-4 border-b border-[#c59a60]/25 pb-5 sm:flex-row sm:items-end">
                    <div>
                      <p className="font-gallery-script text-2xl text-[#d8b373]">
                        {groupMode === "year"
                          ? `Season Chronicle · Act ${secIdx + 1}`
                          : groupMode === "venue"
                            ? "Stage & Grounds Archive"
                            : "Production Portfolio"}
                      </p>
                      <h2 className="mt-1 font-gallery-serif text-4xl font-bold tracking-wide text-[#f6ede0] sm:text-5xl">
                        {groupLabel}
                      </h2>
                    </div>

                    <p className="font-gallery-plaque text-xs uppercase tracking-[0.24em] text-[#c59a60]">
                      {groupItems.length}{" "}
                      {groupItems.length === 1 ? "Collection" : "Collections"}
                    </p>
                  </div>

                  {/* Framed Collages Grid */}
                  <div className="grid gap-8 md:grid-cols-2">
                    {groupItems.map((item, idx) => (
                      <motion.div
                        key={item.id}
                        initial={{ opacity: 0, y: 22 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, amount: 0.12 }}
                        transition={{
                          duration: 0.5,
                          delay: Math.min(idx * 0.08, 0.35),
                        }}
                      >
                        <GalleryCollageFrame
                          item={item}
                          onPhotoClick={(photoIndex) =>
                            setLightboxState({ item, photoIndex })
                          }
                        />
                      </motion.div>
                    ))}
                  </div>

                  {secIdx < groupedSections.length - 1 && (
                    <BotanicalDivider className="mt-16" />
                  )}
                </section>
              );
            })}
          </div>
        )}
      </div>

      {/* Interactive Lightbox */}
      {lightboxState && (
        <GalleryLightbox
          item={lightboxState.item}
          photoIndex={lightboxState.photoIndex}
          onClose={() => setLightboxState(null)}
          onChangeIndex={(nextIdx) =>
            setLightboxState((prev) =>
              prev ? { ...prev, photoIndex: nextIdx } : null
            )
          }
        />
      )}
    </main>
  );
}
