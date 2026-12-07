"use client";

import { useEffect, useState, useCallback } from "react";
import { motion, AnimatePresence } from "motion/react";
import { fetchPublicEvents, resolveMediaUrl, type EventItem } from "@/lib/api";

const EVENT_CATEGORIES = [
  "All",
  "Nukkad Natak",
  "Stage Play",
  "Monoact",
  "Mime",
  "Short Film",
  "Ad Filmmaking",
  "Workshop",
  "Festival Showcase",
];

function safeHref(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return null;
}

function formatEventDate(iso: string | null): string {
  if (!iso) return "Date To Be Announced";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Date To Be Announced";
  return d.toLocaleString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function EventsView() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [statusTab, setStatusTab] = useState<"all" | "upcoming" | "completed">("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [search, setSearch] = useState("");
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchPublicEvents({
        status:
          statusTab === "upcoming" || statusTab === "completed"
            ? statusTab
            : undefined,
        category: categoryFilter !== "All" ? categoryFilter : undefined,
        search,
      });
      setEvents(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Events are temporarily unavailable."
      );
    } finally {
      setLoading(false);
    }
  }, [statusTab, categoryFilter, search]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadEvents();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadEvents]);

  return (
    <main className="min-h-screen bg-[#121215] pt-28 pb-24 text-[#F1E7D8]">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        {/* Header */}
        <div className="flex flex-col justify-between gap-6 border-b border-[#C59A60]/25 pb-10 md:flex-row md:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.34em] text-[#C59A60]">
              Stage &amp; Street Calendar
            </p>
            <h1 className="mt-3 font-display text-4xl font-bold tracking-wide text-[#F1E7D8] sm:text-6xl">
              ENTERACT Events
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#A7A09A] sm:text-base">
              Upcoming stage productions, Nukkad Nataks, monoacts, workshops,
              and festival showcases.
            </p>
          </div>
        </div>

        {/* Status Tabs + Search */}
        <div className="mt-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex flex-wrap gap-2">
            {[
              { id: "all" as const, label: "All Events" },
              { id: "upcoming" as const, label: "Upcoming" },
              { id: "completed" as const, label: "Past Productions" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusTab(tab.id)}
                className={`rounded-full px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] transition ${
                  statusTab === tab.id
                    ? "border border-[#C59A60] bg-[#72252B] text-[#F1E7D8] shadow-md"
                    : "border border-white/15 bg-white/5 text-[#A7A09A] hover:border-[#C59A60]/50 hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search events, venues, categories..."
            className="w-full rounded-full border border-[#C59A60]/30 bg-[#1a191e] px-4 py-2 text-sm text-[#F1E7D8] placeholder:text-[#A7A09A] focus:border-[#C59A60] focus:outline-none sm:w-72"
          />
        </div>

        {/* Category Filter Pills */}
        <div className="mt-4 flex flex-wrap gap-2">
          {EVENT_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`rounded-lg px-3 py-1.5 text-[11px] font-medium tracking-wider transition ${
                categoryFilter === cat
                  ? "bg-[#C59A60] text-[#171719] font-bold"
                  : "border border-white/10 bg-[#1a191e] text-[#A7A09A] hover:border-[#C59A60]/40 hover:text-[#F1E7D8]"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Silent Skeleton Cards */}
        {loading && (
          <div className="mt-12 grid gap-8 md:grid-cols-2 min-[900px]:grid-cols-3">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={`event-skel-${idx}`}
                className="h-96 animate-pulse rounded-2xl border border-[#C59A60]/15 bg-[#1b1a1f]/75"
              />
            ))}
          </div>
        )}

        {/* Calm Retry View */}
        {!loading && error && (
          <div className="mt-12 rounded-2xl border border-white/10 bg-[#1a191e] p-8 text-center">
            <p className="text-base font-semibold text-[#F1E7D8]">
              Events could not be loaded right now.
            </p>
            <button
              type="button"
              onClick={loadEvents}
              className="mt-4 rounded-full border border-[#C59A60]/45 bg-[#72252B]/60 px-5 py-2 text-xs font-semibold uppercase tracking-wider text-[#F1E7D8] transition hover:bg-[#72252B]"
            >
              Try Again
            </button>
          </div>
        )}

        {/* Empty State */}
        {!loading && !error && events.length === 0 && (
          <div className="mt-12 rounded-2xl border border-[#C59A60]/20 bg-[#1a191e] p-12 text-center">
            <p className="text-lg font-semibold text-[#F1E7D8]">
              No published events match your selection yet.
            </p>
            <p className="mt-2 text-sm text-[#A7A09A]">
              New published events will appear here automatically.
            </p>
          </div>
        )}

        {/* Dynamic Event Cards Grid */}
        {!loading && !error && events.length > 0 && (
          <div className="mt-12 grid gap-8 md:grid-cols-2 min-[900px]:grid-cols-3">
            {events.map((ev, idx) => {
              const infoHref = safeHref(ev.event_link);
              const regHref = safeHref(ev.registration_link);

              return (
                <motion.article
                  key={ev.id}
                  initial={{ opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, delay: idx * 0.05 }}
                  whileHover={{ y: -6 }}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-[#C59A60]/25 bg-[#1b1a1f] shadow-xl transition-colors hover:border-[#C59A60]/60"
                >
                  {/* Event Poster */}
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#121215]">
                    {ev.image_url ? (
                      <img
                        src={resolveMediaUrl(ev.image_url)}
                        alt={ev.event_name}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#3a0a10] via-[#1c1316] to-[#121215] px-4 text-center">
                        <span className="text-4xl">🎭</span>
                        <span className="mt-2 font-display text-sm font-bold tracking-[0.2em] text-[#C59A60] uppercase">
                          {ev.category}
                        </span>
                      </div>
                    )}

                    {/* Top Badges */}
                    <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                      <span className="rounded-full border border-[#C59A60]/40 bg-[#171719]/85 px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#C59A60] backdrop-blur-sm">
                        {ev.category}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider backdrop-blur-sm ${
                            ev.status === "upcoming"
                              ? "bg-emerald-500/25 text-emerald-200 border border-emerald-400/40"
                              : "bg-white/15 text-[#F1E7D8] border border-white/20"
                          }`}
                        >
                          {ev.status === "upcoming" ? "Upcoming" : "Completed"}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="flex flex-1 flex-col justify-between p-6">
                    <div>
                      <p className="text-xs font-medium text-[#C59A60]">
                        {formatEventDate(ev.event_date)}
                      </p>
                      <h2 className="mt-2 font-display text-2xl font-bold leading-snug text-[#F1E7D8]">
                        {ev.event_name}
                      </h2>
                      {ev.venue && (
                        <p className="mt-1 text-xs text-[#A7A09A]">
                          📍 {ev.venue}
                        </p>
                      )}
                      <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-[#F1E7D8]/80">
                        {ev.description || "Details coming soon."}
                      </p>
                    </div>

                    {/* Card Actions & Accessible Links */}
                    <div className="mt-6 flex flex-wrap items-center gap-2.5 border-t border-white/10 pt-4">
                      <button
                        type="button"
                        onClick={() => setSelectedEvent(ev)}
                        className="rounded-full border border-[#C59A60]/50 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[#F1E7D8] transition hover:bg-[#C59A60]/15"
                      >
                        View Details
                      </button>

                      {regHref && (
                        <a
                          href={regHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-full bg-[#72252B] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#F1E7D8] ring-1 ring-[#C59A60]/50 transition hover:bg-[#8a2d34]"
                        >
                          Register ↗
                        </a>
                      )}

                      {infoHref && (
                        <a
                          href={infoHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-full border border-white/20 bg-white/5 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[#C59A60] transition hover:border-[#C59A60]"
                        >
                          Event Link ↗
                        </a>
                      )}
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </div>
        )}
      </div>

      {/* =========================================================
          EVENT DETAILS MODAL
         ========================================================= */}
      <AnimatePresence>
        {selectedEvent && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedEvent(null)}
            className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 16 }}
              onClick={(e) => e.stopPropagation()}
              className="my-8 w-full max-w-2xl overflow-hidden rounded-2xl border border-[#C59A60]/40 bg-[#171719] text-[#F1E7D8] shadow-2xl"
            >
              {/* Modal Poster */}
              {selectedEvent.image_url ? (
                <div className="relative aspect-[16/9] w-full bg-[#121215]">
                  <img
                    src={resolveMediaUrl(selectedEvent.image_url)}
                    alt={selectedEvent.event_name}
                    className="h-full w-full object-cover"
                  />
                </div>
              ) : (
                <div className="flex h-44 w-full flex-col items-center justify-center bg-gradient-to-br from-[#4b0910] via-[#1c1316] to-[#121215]">
                  <span className="text-5xl">🎭</span>
                  <span className="mt-2 text-xs uppercase tracking-[0.25em] text-[#C59A60]">
                    {selectedEvent.category}
                  </span>
                </div>
              )}

              <div className="p-6 sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-[#C59A60]/40 bg-[#72252B]/60 px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#F1E7D8]">
                      {selectedEvent.category}
                    </span>
                    <span className="rounded-full border border-white/15 px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#C59A60]">
                      {selectedEvent.status}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedEvent(null)}
                    className="rounded-full border border-white/20 px-3 py-1 text-xs text-[#A7A09A] hover:text-white"
                  >
                    ✕ Close
                  </button>
                </div>

                <h2 className="mt-4 font-display text-3xl font-bold text-[#F1E7D8]">
                  {selectedEvent.event_name}
                </h2>

                <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-xs text-[#C59A60]">
                  <span>🗓 {formatEventDate(selectedEvent.event_date)}</span>
                  {selectedEvent.venue && <span>📍 {selectedEvent.venue}</span>}
                </div>

                <p className="mt-5 whitespace-pre-line text-sm leading-relaxed text-[#F1E7D8]/85">
                  {selectedEvent.description || "No additional description provided."}
                </p>

                <div className="mt-8 flex flex-wrap gap-3 border-t border-white/10 pt-5">
                  {safeHref(selectedEvent.registration_link) && (
                    <a
                      href={safeHref(selectedEvent.registration_link) || "#"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-full bg-[#72252B] px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-white ring-1 ring-[#C59A60]/60 transition hover:bg-[#8a2d34]"
                    >
                      Register Now ↗
                    </a>
                  )}

                  {safeHref(selectedEvent.event_link) && (
                    <a
                      href={safeHref(selectedEvent.event_link) || "#"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-full border border-[#C59A60]/50 px-6 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#C59A60] transition hover:bg-[#C59A60]/15"
                    >
                      Open Event Link ↗
                    </a>
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
