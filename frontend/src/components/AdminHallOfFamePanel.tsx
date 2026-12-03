"use client";

import { useCallback, useEffect, useState } from "react";
import {
  createAdminHallOfFameEntry,
  deleteAdminHallOfFameEntry,
  fetchAdminHallOfFame,
  updateAdminHallOfFameEntry,
  type HallOfFameEntry,
} from "@/lib/api";

const fieldClass =
  "mt-1 w-full rounded-xl border border-white/10 bg-[#07101a] px-4 py-3 text-sm text-white outline-none transition placeholder:text-white/30 focus:border-cyan-300/60";

export default function AdminHallOfFamePanel() {
  const [entries, setEntries] = useState<HallOfFameEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<HallOfFameEntry | null>(null);
  const [title, setTitle] = useState("");
  const [year, setYear] = useState("");
  const [place, setPlace] = useState("");
  const [position, setPosition] = useState("");
  const [description, setDescription] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const loadEntries = useCallback(async () => {
    setLoading(true);
    try {
      setEntries(await fetchAdminHallOfFame());
    } catch (error) {
      setBanner({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Failed to load Hall of Fame entries.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadEntries();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadEntries]);

  function openCreate() {
    setEditing(null);
    setTitle("");
    setYear("");
    setPlace("");
    setPosition("");
    setDescription("");
    setImageFile(null);
    setModalOpen(true);
  }

  function openEdit(entry: HallOfFameEntry) {
    setEditing(entry);
    setTitle(entry.title);
    setYear(entry.year);
    setPlace(entry.place);
    setPosition(entry.position);
    setDescription(entry.description);
    setImageFile(null);
    setModalOpen(true);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setBanner(null);
    const formData = new FormData();
    formData.append("title", title.trim());
    formData.append("year", year.trim());
    formData.append("place", place.trim());
    formData.append("position", position.trim());
    formData.append("description", description.trim());
    if (imageFile) formData.append("image", imageFile);

    try {
      if (editing) {
        await updateAdminHallOfFameEntry(editing.id, formData);
        setBanner({ type: "success", text: "Hall of Fame entry updated." });
      } else {
        await createAdminHallOfFameEntry(formData);
        setBanner({ type: "success", text: "Hall of Fame entry added." });
      }
      setModalOpen(false);
      await loadEntries();
    } catch (error) {
      setBanner({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Failed to save Hall of Fame entry.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(entry: HallOfFameEntry) {
    if (!window.confirm(`Permanently remove "${entry.title}"?`)) return;
    setBanner(null);
    try {
      await deleteAdminHallOfFameEntry(entry.id);
      setBanner({ type: "success", text: "Hall of Fame entry deleted." });
      await loadEntries();
    } catch (error) {
      setBanner({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Failed to delete Hall of Fame entry.",
      });
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.24em] text-cyan-300">
            ENTERACT · ARCHIVE
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold text-[#F1E7D8]">
            Hall of Fame
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#A7A09A]">
            Add award and production records to the 3D Hall of Fame. Each entry
            appears on a gallery wall with its year, venue, position, and image.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="shrink-0 rounded-full bg-[#72252B] px-6 py-3 text-xs font-bold uppercase tracking-[0.18em] text-[#F1E7D8] ring-1 ring-[#C59A60]/60 transition hover:bg-[#8a2d34]"
        >
          + Add achievement
        </button>
      </header>

      {banner && (
        <p
          role="status"
          className={`rounded-xl border px-4 py-3 text-sm ${
            banner.type === "success"
              ? "border-emerald-400/30 bg-emerald-950/30 text-emerald-200"
              : "border-rose-400/30 bg-rose-950/30 text-rose-200"
          }`}
        >
          {banner.text}
        </p>
      )}

      {loading ? (
        <p className="rounded-2xl border border-white/10 bg-[#0b1520] p-10 text-center text-sm text-[#A7A09A]">
          Loading archive…
        </p>
      ) : entries.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-white/15 bg-[#0b1520] p-10 text-center text-sm text-[#A7A09A]">
          No achievements yet. Add the first Hall of Fame entry.
        </p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {entries.map((entry) => (
            <article
              key={entry.id}
              className="overflow-hidden rounded-2xl border border-cyan-400/15 bg-[#0b1520] sm:flex"
            >
              <div
                aria-hidden="true"
                className="min-h-44 shrink-0 bg-cover bg-center sm:w-40"
                style={{
                  backgroundImage: entry.image_url
                    ? `linear-gradient(180deg, transparent, rgba(7,11,16,.55)), url("${entry.image_url}")`
                    : "linear-gradient(135deg, #40151d, #c59a60)",
                }}
              />
              <div className="flex min-w-0 flex-1 flex-col p-5">
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#C59A60]">
                  {entry.year} · {entry.position}
                </p>
                <h2 className="mt-2 font-display text-xl font-bold text-white">
                  {entry.title}
                </h2>
                <p className="mt-1 text-xs text-cyan-100/70">{entry.place}</p>
                {entry.description && (
                  <p className="mt-3 line-clamp-3 text-xs leading-relaxed text-[#A7A09A]">
                    {entry.description}
                  </p>
                )}
                <div className="mt-auto flex gap-2 pt-5">
                  <button
                    type="button"
                    onClick={() => openEdit(entry)}
                    className="rounded-lg border border-cyan-300/25 px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-cyan-100 transition hover:bg-cyan-300/10"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(entry)}
                    className="rounded-lg border border-rose-300/25 px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-rose-200 transition hover:bg-rose-300/10"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSubmit}
            className="my-8 w-full max-w-2xl space-y-5 rounded-2xl border border-cyan-300/25 bg-[#08121c] p-6 shadow-2xl sm:p-8"
          >
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-cyan-300">
                  Archive record
                </p>
                <h2 className="mt-1 font-display text-2xl font-bold text-white">
                  {editing ? "Edit achievement" : "Add achievement"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close form"
                className="rounded-lg px-3 py-1 text-xl text-[#A7A09A] hover:bg-white/10 hover:text-white"
              >
                ×
              </button>
            </div>

            <label className="block text-xs font-semibold uppercase tracking-wider text-[#A7A09A]">
              Achievement title
              <input
                required
                maxLength={180}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                className={fieldClass}
                placeholder="e.g. Goonj — Festival Recognition"
              />
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#A7A09A]">
                Year / batch
                <input
                  required
                  maxLength={32}
                  value={year}
                  onChange={(event) => setYear(event.target.value)}
                  className={fieldClass}
                  placeholder="2024 or 2023–24"
                />
              </label>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#A7A09A]">
                Position / recognition
                <input
                  required
                  maxLength={120}
                  value={position}
                  onChange={(event) => setPosition(event.target.value)}
                  className={fieldClass}
                  placeholder="Winner, finalist, recognition…"
                />
              </label>
            </div>

            <label className="block text-xs font-semibold uppercase tracking-wider text-[#A7A09A]">
              Place / festival
              <input
                required
                maxLength={180}
                value={place}
                onChange={(event) => setPlace(event.target.value)}
                className={fieldClass}
                placeholder="Festival or venue"
              />
            </label>

            <label className="block text-xs font-semibold uppercase tracking-wider text-[#A7A09A]">
              Story / details
              <textarea
                rows={4}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                className={fieldClass}
                placeholder="Add a short description of the achievement."
              />
            </label>

            <label className="block text-xs font-semibold uppercase tracking-wider text-[#A7A09A]">
              Photo
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) =>
                  setImageFile(event.target.files?.[0] ?? null)
                }
                className={`${fieldClass} file:mr-3 file:rounded-md file:border-0 file:bg-cyan-300/10 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-cyan-100`}
              />
              <span className="mt-1 block text-[10px] normal-case tracking-normal text-[#A7A09A]">
                JPG, PNG, or WebP, up to 5 MB. Leave empty when editing to keep
                the existing photo.
              </span>
            </label>

            <div className="flex flex-wrap justify-end gap-3 border-t border-white/10 pt-5">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-full border border-white/15 px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#A7A09A] transition hover:bg-white/5"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-full bg-cyan-600 px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-white transition hover:bg-cyan-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving ? "Saving…" : editing ? "Save changes" : "Add to archive"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
