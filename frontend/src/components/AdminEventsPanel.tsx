"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  createAdminEvent,
  deleteAdminEvent,
  fetchAdminEvents,
  resolveMediaUrl,
  updateAdminEvent,
  type EventItem,
  type EventStats,
  type EventStatus,
} from "@/lib/api";

const EVENT_CATEGORIES = [
  "Nukkad Natak",
  "Stage Play",
  "Monoact",
  "Mime",
  "Short Film",
  "Ad Filmmaking",
  "Workshop",
  "Festival Showcase",
];

function toDatetimeLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export default function AdminEventsPanel() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [stats, setStats] = useState<EventStats>({
    upcoming: 0,
    completed: 0,
    draft: 0,
    featured: 0,
    total: 0,
  });
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [search, setSearch] = useState("");
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Create / Edit Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [eventName, setEventName] = useState("");
  const [category, setCategory] = useState("Nukkad Natak");
  const [status, setStatus] = useState<EventStatus>("upcoming");
  const [eventDate, setEventDate] = useState("");
  const [venue, setVenue] = useState("");
  const [description, setDescription] = useState("");
  const [eventLink, setEventLink] = useState("");
  const [registrationLink, setRegistrationLink] = useState("");
  const [isFeatured, setIsFeatured] = useState(false);
  const [posterUrlInput, setPosterUrlInput] = useState("");
  const [posterFile, setPosterFile] = useState<File | null>(null);
  const [posterPreview, setPosterPreview] = useState("");
  const [saving, setSaving] = useState(false);

  // Delete confirmation modal
  const [deleteTarget, setDeleteTarget] = useState<EventItem | null>(null);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchAdminEvents({
        status: statusFilter || undefined,
        search,
      });
      setEvents(res.events);
      setStats(res.stats);
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to load events",
      });
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadEvents();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadEvents]);

  function openCreateModal() {
    setEditingEvent(null);
    setEventName("");
    setCategory("Nukkad Natak");
    setStatus("upcoming");
    setEventDate("");
    setVenue("");
    setDescription("");
    setEventLink("");
    setRegistrationLink("");
    setIsFeatured(false);
    setPosterUrlInput("");
    setPosterFile(null);
    setPosterPreview("");
    setModalOpen(true);
  }

  function openEditModal(ev: EventItem) {
    setEditingEvent(ev);
    setEventName(ev.event_name);
    setCategory(ev.category);
    setStatus(ev.status);
    setEventDate(toDatetimeLocalInput(ev.event_date));
    setVenue(ev.venue);
    setDescription(ev.description);
    setEventLink(ev.event_link);
    setRegistrationLink(ev.registration_link);
    setIsFeatured(ev.is_featured);
    setPosterUrlInput(ev.image_url);
    setPosterFile(null);
    setPosterPreview(ev.image_url);
    setModalOpen(true);
  }

  function handlePosterFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] || null;
    if (posterPreview && posterPreview.startsWith("blob:")) {
      URL.revokeObjectURL(posterPreview);
    }
    setPosterFile(file);
    if (file) {
      setPosterPreview(URL.createObjectURL(file));
    } else {
      setPosterPreview(posterUrlInput || editingEvent?.image_url || "");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setBanner(null);

    try {
      const fd = new FormData();
      fd.append("event_name", eventName.trim());
      fd.append("category", category.trim());
      fd.append("status", status);
      fd.append("event_date", eventDate ? new Date(eventDate).toISOString() : "");
      fd.append("venue", venue.trim());
      fd.append("description", description.trim());
      fd.append("event_link", eventLink.trim());
      fd.append("registration_link", registrationLink.trim());
      fd.append("is_featured", String(isFeatured));
      if (posterFile) {
        fd.append("image", posterFile);
      } else {
        fd.append("image_url", posterUrlInput.trim());
      }

      if (editingEvent) {
        await updateAdminEvent(editingEvent.id, fd);
        setBanner({
          type: "success",
          text: `Updated event "${eventName.trim()}" successfully.`,
        });
      } else {
        await createAdminEvent(fd);
        setBanner({
          type: "success",
          text:
            status === "draft"
              ? `Saved "${eventName.trim()}" as a Draft.`
              : `Published "${eventName.trim()}" to /events!`,
        });
      }

      setModalOpen(false);
      await loadEvents();
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to save event",
      });
    } finally {
      setSaving(false);
    }
  }

  async function quickToggleStatus(ev: EventItem) {
    const nextStatus: EventStatus = ev.status === "draft" ? "upcoming" : "draft";
    const fd = new FormData();
    fd.append("status", nextStatus);
    try {
      await updateAdminEvent(ev.id, fd);
      setBanner({
        type: "success",
        text:
          nextStatus === "upcoming"
            ? `Published "${ev.event_name}" to /events.`
            : `Moved "${ev.event_name}" to Draft.`,
      });
      await loadEvents();
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to change status",
      });
    }
  }

  async function quickToggleFeatured(ev: EventItem) {
    const fd = new FormData();
    fd.append("is_featured", String(!ev.is_featured));
    try {
      await updateAdminEvent(ev.id, fd);
      await loadEvents();
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to update featured flag",
      });
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    try {
      await deleteAdminEvent(deleteTarget.id);
      setBanner({
        type: "success",
        text: `Deleted event "${deleteTarget.event_name}".`,
      });
      setDeleteTarget(null);
      await loadEvents();
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to delete event",
      });
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-3xl font-bold text-[#F1E7D8]">
            Event Management CMS
          </h2>
          <p className="mt-1 text-sm text-[#A7A09A]">
            Publish upcoming plays, Nukkad Nataks, posters, details, and
            external registration or event links directly to /events.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            href="/events"
            className="rounded-full border border-[#C59A60]/40 px-4 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-[#C59A60] hover:bg-[#C59A60]/10"
          >
            View /events ↗
          </Link>
          <button
            type="button"
            onClick={openCreateModal}
            className="rounded-full bg-[#72252B] px-6 py-3 text-xs font-bold uppercase tracking-[0.2em] text-[#F1E7D8] ring-1 ring-[#C59A60]/60 transition hover:bg-[#8a2d34]"
          >
            + Create Event
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[
          { label: "Upcoming", value: stats.upcoming, accent: "text-emerald-300" },
          { label: "Completed", value: stats.completed, accent: "text-cyan-300" },
          { label: "Drafts", value: stats.draft, accent: "text-amber-300" },
          { label: "Featured", value: stats.featured, accent: "text-[#C59A60]" },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-2xl border border-cyan-400/20 bg-[#0b1520] p-5"
          >
            <p className={`font-display text-3xl font-bold ${card.accent}`}>
              {card.value}
            </p>
            <p className="mt-1 text-xs uppercase tracking-[0.18em] text-[#A7A09A]">
              {card.label}
            </p>
          </div>
        ))}
      </div>

      {banner && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm ${
            banner.type === "success"
              ? "border-emerald-400/40 bg-emerald-950/40 text-emerald-200"
              : "border-rose-400/40 bg-rose-950/40 text-rose-200"
          }`}
        >
          <span>{banner.text}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="text-xs opacity-70 hover:opacity-100"
          >
            ✕
          </button>
        </div>
      )}

      {/* Filter & Table */}
      <div className="space-y-5 rounded-2xl border border-cyan-400/20 bg-[#0b1520] p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex flex-wrap gap-2">
            {[
              { label: "All", value: "" },
              { label: "Upcoming", value: "upcoming" },
              { label: "Completed", value: "completed" },
              { label: "Draft", value: "draft" },
            ].map((btn) => (
              <button
                key={btn.label}
                type="button"
                onClick={() => setStatusFilter(btn.value)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider transition ${
                  statusFilter === btn.value
                    ? "border border-cyan-300 bg-cyan-500/25 text-cyan-200"
                    : "border border-white/10 bg-white/5 text-[#A7A09A] hover:text-white"
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>

          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search events..."
            className="rounded-full border border-cyan-400/25 bg-[#060d15] px-4 py-1.5 text-xs text-white focus:border-cyan-300 focus:outline-none"
          />
        </div>

        {loading ? (
          <div className="space-y-3 py-6">
            <div className="h-14 animate-pulse rounded-xl bg-white/5" />
            <div className="h-14 animate-pulse rounded-xl bg-white/5" />
          </div>
        ) : events.length === 0 ? (
          <p className="py-10 text-center text-sm text-[#A7A09A]">
            No events found. Click &ldquo;+ Create Event&rdquo; to publish one.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-[11px] uppercase tracking-[0.16em] text-[#A7A09A]">
                  <th className="py-3 pr-4">Event</th>
                  <th className="py-3 pr-4">Category</th>
                  <th className="py-3 pr-4">Links</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {events.map((ev) => (
                  <tr key={ev.id} className="hover:bg-white/[0.02]">
                    <td className="py-3.5 pr-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-12 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-cyan-400/30 bg-[#071520] text-lg">
                          {ev.image_url ? (
                            <img
                              src={resolveMediaUrl(ev.image_url)}
                              alt={ev.event_name}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            "🎭"
                          )}
                        </div>
                        <div>
                          <p className="font-semibold text-white">
                            {ev.event_name}
                          </p>
                          <p className="text-[11px] text-[#A7A09A]">
                            {ev.event_date
                              ? new Date(ev.event_date).toLocaleDateString()
                              : "TBA"}
                            {ev.venue ? ` · ${ev.venue}` : ""}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 pr-4 text-xs text-cyan-200">
                      {ev.category}
                    </td>
                    <td className="py-3.5 pr-4 text-xs">
                      <div className="flex flex-col gap-1">
                        {ev.event_link ? (
                          <a
                            href={ev.event_link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-cyan-300 hover:underline"
                          >
                            Info Link ↗
                          </a>
                        ) : (
                          <span className="text-slate-500">No info link</span>
                        )}
                        {ev.registration_link && (
                          <a
                            href={ev.registration_link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#C59A60] hover:underline"
                          >
                            Registration ↗
                          </a>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 pr-4">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                            ev.status === "upcoming"
                              ? "bg-emerald-500/20 text-emerald-300"
                              : ev.status === "completed"
                              ? "bg-cyan-500/20 text-cyan-200"
                              : "bg-amber-500/20 text-amber-300"
                          }`}
                        >
                          {ev.status}
                        </span>
                        {ev.is_featured && (
                          <span className="rounded-full bg-[#C59A60]/25 px-2 py-0.5 text-[10px] font-semibold text-[#C59A60]">
                            ★
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 text-right">
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => quickToggleFeatured(ev)}
                          title="Toggle Featured"
                          className={`rounded-lg border px-2 py-1 text-xs ${
                            ev.is_featured
                              ? "border-[#C59A60] text-[#C59A60] bg-[#C59A60]/15"
                              : "border-white/15 text-[#A7A09A] hover:text-white"
                          }`}
                        >
                          ★
                        </button>
                        <button
                          type="button"
                          onClick={() => quickToggleStatus(ev)}
                          className="rounded-lg border border-amber-400/30 px-2.5 py-1 text-xs text-amber-200 hover:bg-amber-500/15"
                        >
                          {ev.status === "draft" ? "Publish" : "Draft"}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(ev)}
                          className="rounded-lg border border-cyan-400/30 px-2.5 py-1 text-xs text-cyan-200 hover:bg-cyan-500/15"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(ev)}
                          className="rounded-lg border border-rose-400/30 px-2.5 py-1 text-xs text-rose-200 hover:bg-rose-500/15"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* =========================================================
          CREATE / EDIT EVENT MODAL
         ========================================================= */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-sm">
          <div className="my-8 grid w-full max-w-5xl gap-8 rounded-2xl border border-[#C59A60]/35 bg-[#0e141b] p-6 shadow-2xl lg:grid-cols-12 lg:p-8">
            <div className="lg:col-span-7">
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <h3 className="font-display text-2xl font-bold text-[#F1E7D8]">
                  {editingEvent ? "Edit Event" : "Create & Publish Event"}
                </h3>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-full border border-white/20 px-3 py-1 text-xs text-[#A7A09A] hover:text-white"
                >
                  ✕ Close
                </button>
              </div>

              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-cyan-200">
                    Event Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={eventName}
                    onChange={(e) => setEventName(e.target.value)}
                    placeholder="e.g. THE FINAL ACT or AGAAZ – Nukkad Natak"
                    className="mt-1.5 w-full rounded-xl border border-cyan-400/30 bg-[#050c14] px-3.5 py-2.5 text-sm text-white focus:border-cyan-300 focus:outline-none"
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-cyan-200">
                      Category *
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-cyan-400/30 bg-[#050c14] px-3.5 py-2.5 text-sm text-white focus:border-cyan-300 focus:outline-none"
                    >
                      {EVENT_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-cyan-200">
                      Status *
                    </label>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value as EventStatus)}
                      className="mt-1.5 w-full rounded-xl border border-cyan-400/30 bg-[#050c14] px-3.5 py-2.5 text-sm text-white focus:border-cyan-300 focus:outline-none"
                    >
                      <option value="upcoming">Upcoming (Published)</option>
                      <option value="completed">Completed (Past Event)</option>
                      <option value="draft">Draft (Hidden from Public)</option>
                    </select>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-cyan-200">
                      Event Date &amp; Time
                    </label>
                    <input
                      type="datetime-local"
                      value={eventDate}
                      onChange={(e) => setEventDate(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-cyan-400/30 bg-[#050c14] px-3.5 py-2.5 text-sm text-white focus:border-cyan-300 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-cyan-200">
                      Venue / Stage
                    </label>
                    <input
                      type="text"
                      value={venue}
                      onChange={(e) => setVenue(e.target.value)}
                      placeholder="e.g. SAC Auditorium, NIT Durgapur"
                      className="mt-1.5 w-full rounded-xl border border-cyan-400/30 bg-[#050c14] px-3.5 py-2.5 text-sm text-white focus:border-cyan-300 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-cyan-200">
                    Event Poster Upload (JPG, PNG, WebP · Max 5 MB)
                  </label>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handlePosterFileChange}
                    className="mt-1.5 block w-full rounded-xl border border-cyan-400/30 bg-[#050c14] p-2.5 text-xs text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-[#72252B] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
                  />
                  <input
                    type="url"
                    value={posterUrlInput}
                    onChange={(e) => {
                      setPosterUrlInput(e.target.value);
                      if (!posterFile) setPosterPreview(e.target.value);
                    }}
                    placeholder="Or paste an optional poster image URL (https://...)"
                    className="mt-2 w-full rounded-xl border border-cyan-400/20 bg-[#050c14] px-3.5 py-2 text-xs text-white placeholder:text-slate-500 focus:border-cyan-300 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-cyan-200">
                    Event Details / Description *
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Full details, theme, highlights, and performance schedule..."
                    className="mt-1.5 w-full rounded-xl border border-cyan-400/30 bg-[#050c14] px-3.5 py-2.5 text-sm text-white focus:border-cyan-300 focus:outline-none"
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-cyan-200">
                      Event Link (Optional)
                    </label>
                    <input
                      type="url"
                      value={eventLink}
                      onChange={(e) => setEventLink(e.target.value)}
                      placeholder="https://youtube.com/... or event page"
                      className="mt-1.5 w-full rounded-xl border border-cyan-400/30 bg-[#050c14] px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-cyan-300 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-cyan-200">
                      Registration Link (Optional)
                    </label>
                    <input
                      type="url"
                      value={registrationLink}
                      onChange={(e) => setRegistrationLink(e.target.value)}
                      placeholder="https://forms.gle/... or registration URL"
                      className="mt-1.5 w-full rounded-xl border border-cyan-400/30 bg-[#050c14] px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-cyan-300 focus:outline-none"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2.5 pt-1 text-xs font-medium text-[#C59A60]">
                  <input
                    type="checkbox"
                    checked={isFeatured}
                    onChange={(e) => setIsFeatured(e.target.checked)}
                    className="h-4 w-4 accent-[#C59A60]"
                  />
                  Mark as Featured Event (highlighted on /events)
                </label>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="rounded-full border border-white/20 px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#A7A09A] hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-full bg-[#72252B] px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-white ring-1 ring-[#C59A60]/50 hover:bg-[#8a2d34] disabled:opacity-60"
                  >
                    {saving
                      ? "Saving..."
                      : editingEvent
                      ? "Save Changes"
                      : status === "draft"
                      ? "Save Draft"
                      : "Publish Event"}
                  </button>
                </div>
              </form>
            </div>

            {/* Live Card Preview */}
            <div className="flex flex-col justify-center rounded-2xl border border-[#C59A60]/25 bg-[#121215] p-5 lg:col-span-5">
              <p className="mb-4 text-center text-[11px] font-semibold uppercase tracking-[0.26em] text-[#C59A60]">
                Live Event Card Preview
              </p>

              <div className="overflow-hidden rounded-2xl border border-[#C59A60]/30 bg-[#1b1a1f] shadow-xl">
                <div className="relative aspect-[16/10] w-full bg-[#0c0c0f]">
                  {posterPreview ? (
                    <img
                      src={resolveMediaUrl(posterPreview)}
                      alt={eventName || "Poster Preview"}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#3a0a10] via-[#1c1316] to-[#121215]">
                      <span className="text-4xl">🎭</span>
                      <span className="mt-2 text-xs font-bold uppercase tracking-widest text-[#C59A60]">
                        {category}
                      </span>
                    </div>
                  )}
                  <span className="absolute top-3 left-3 rounded-full border border-[#C59A60]/40 bg-[#171719]/85 px-2.5 py-0.5 text-[10px] font-semibold uppercase text-[#C59A60]">
                    {category}
                  </span>
                </div>

                <div className="p-5">
                  <p className="text-[11px] text-[#C59A60]">
                    {eventDate
                      ? new Date(eventDate).toLocaleString()
                      : "Date To Be Announced"}
                  </p>
                  <h4 className="mt-1.5 font-display text-xl font-bold text-[#F1E7D8]">
                    {eventName.trim() || "EVENT TITLE"}
                  </h4>
                  {venue.trim() && (
                    <p className="mt-1 text-xs text-[#A7A09A]">
                      📍 {venue.trim()}
                    </p>
                  )}
                  <p className="mt-2.5 line-clamp-3 text-xs leading-relaxed text-[#F1E7D8]/80">
                    {description.trim() || "Event description preview..."}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {registrationLink.trim() && (
                      <span className="rounded-full bg-[#72252B] px-3 py-1 text-[10px] font-bold uppercase text-white">
                        Register ↗
                      </span>
                    )}
                    {eventLink.trim() && (
                      <span className="rounded-full border border-[#C59A60]/40 px-3 py-1 text-[10px] font-semibold uppercase text-[#C59A60]">
                        Event Link ↗
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-rose-400/35 bg-[#0b1520] p-6 shadow-2xl">
            <h3 className="font-display text-xl font-bold text-white">
              Delete Event?
            </h3>
            <p className="mt-2 text-sm text-[#A7A09A]">
              This will permanently remove &ldquo;{deleteTarget.event_name}
              &rdquo; from the public events page.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-full border border-white/20 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[#A7A09A]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="rounded-full bg-rose-700 px-5 py-2 text-xs font-bold uppercase tracking-wider text-white hover:bg-rose-600"
              >
                Delete Event
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
