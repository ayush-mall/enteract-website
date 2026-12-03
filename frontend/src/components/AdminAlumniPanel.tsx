"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import {
  createAdminAlumni,
  createAdminAlumniSection,
  deleteAdminAlumni,
  fetchAdminAlumni,
  updateAdminAlumni,
  type Alumni,
  type AlumniSection,
} from "@/lib/api";

const inputClass =
  "mt-1.5 w-full rounded-xl border border-cyan-400/30 bg-[#050c14] px-3.5 py-2.5 text-sm text-white focus:border-cyan-300 focus:outline-none";

export default function AdminAlumniPanel() {
  const [sections, setSections] = useState<AlumniSection[]>([]);
  const [loading, setLoading] = useState(true);
  const [sectionName, setSectionName] = useState("");
  const [creatingSection, setCreatingSection] = useState(false);
  const [editing, setEditing] = useState<Alumni | null>(null);
  const [activeSection, setActiveSection] = useState<AlumniSection | null>(null);
  const [name, setName] = useState("");
  const [batch, setBatch] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [description, setDescription] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const loadSections = useCallback(async () => {
    setLoading(true);
    try {
      setSections(await fetchAdminAlumni());
    } catch (error) {
      setBanner({
        type: "error",
        text:
          error instanceof Error ? error.message : "Failed to load alumni.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadSections();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadSections]);

  async function handleCreateSection(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreatingSection(true);
    setBanner(null);
    try {
      await createAdminAlumniSection(sectionName.trim());
      setSectionName("");
      setBanner({ type: "success", text: "Alumni section created." });
      await loadSections();
    } catch (error) {
      setBanner({
        type: "error",
        text:
          error instanceof Error ? error.message : "Failed to create section.",
      });
    } finally {
      setCreatingSection(false);
    }
  }

  function openAlumniForm(section: AlumniSection, alumnus?: Alumni) {
    setActiveSection(section);
    setEditing(alumnus ?? null);
    setName(alumnus?.name ?? "");
    setBatch(alumnus?.batch ?? "");
    setLinkedinUrl(alumnus?.linkedin_url ?? "");
    setDescription(alumnus?.description ?? "");
    setPhoto(null);
  }

  async function handleSaveAlumni(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeSection) return;
    setSaving(true);
    setBanner(null);
    const formData = new FormData();
    formData.append("section_id", activeSection.id);
    formData.append("name", name.trim());
    formData.append("batch", batch.trim());
    formData.append("linkedin_url", linkedinUrl.trim());
    formData.append("description", description.trim());
    if (photo) formData.append("image", photo);

    try {
      if (editing) {
        await updateAdminAlumni(editing.id, formData);
        setBanner({ type: "success", text: `${name.trim()} updated.` });
      } else {
        await createAdminAlumni(formData);
        setBanner({
          type: "success",
          text: `${name.trim()} added to ${activeSection.name}.`,
        });
      }
      setActiveSection(null);
      setEditing(null);
      await loadSections();
    } catch (error) {
      setBanner({
        type: "error",
        text: error instanceof Error ? error.message : "Failed to save alumni.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(alumnus: Alumni) {
    if (!window.confirm(`Permanently remove ${alumnus.name}?`)) return;
    setBanner(null);
    try {
      await deleteAdminAlumni(alumnus.id);
      setBanner({ type: "success", text: `${alumnus.name} removed.` });
      await loadSections();
    } catch (error) {
      setBanner({
        type: "error",
        text: error instanceof Error ? error.message : "Failed to remove alumni.",
      });
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.24em] text-cyan-300">
          ENTERACT · ALUMNI NETWORK
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold text-[#F1E7D8]">
          Alumni Directory
        </h1>
        <p className="mt-2 text-sm text-[#A7A09A]">
          Create batch or alumni sections, then add people and their LinkedIn
          profiles.
        </p>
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

      <form
        onSubmit={handleCreateSection}
        className="flex flex-col gap-3 rounded-2xl border border-cyan-400/20 bg-[#0b1520] p-5 sm:flex-row sm:items-end"
      >
        <label className="flex-1 text-xs font-semibold uppercase tracking-wider text-cyan-200">
          New alumni section / batch
          <input
            required
            maxLength={120}
            value={sectionName}
            onChange={(event) => setSectionName(event.target.value)}
            className={inputClass}
            placeholder="e.g. Batch of 2020"
          />
        </label>
        <button
          type="submit"
          disabled={creatingSection}
          className="rounded-full bg-[#72252B] px-6 py-3 text-xs font-bold uppercase tracking-wider text-white ring-1 ring-[#C59A60]/50 transition hover:bg-[#8a2d34] disabled:opacity-60"
        >
          {creatingSection ? "Creating…" : "+ Create section"}
        </button>
      </form>

      {loading ? (
        <p className="rounded-2xl border border-white/10 bg-[#0b1520] p-10 text-center text-sm text-[#A7A09A]">
          Loading alumni sections…
        </p>
      ) : sections.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-white/15 bg-[#0b1520] p-10 text-center text-sm text-[#A7A09A]">
          Create an alumni section to start adding alumni.
        </p>
      ) : (
        <div className="space-y-5">
          {sections.map((section) => (
            <section
              key={section.id}
              className="rounded-2xl border border-cyan-400/20 bg-[#0b1520] p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                <div>
                  <h2 className="font-display text-xl font-bold text-white">
                    {section.name}
                  </h2>
                  <p className="mt-1 text-xs text-[#A7A09A]">
                    {section.alumni.length}{" "}
                    {section.alumni.length === 1 ? "alumnus" : "alumni"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openAlumniForm(section)}
                  className="rounded-full border border-cyan-300/35 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-cyan-100 transition hover:bg-cyan-300/10"
                >
                  + Add alumni
                </button>
              </div>

              {section.alumni.length > 0 ? (
                <div className="mt-4 divide-y divide-white/5">
                  {section.alumni.map((alumnus) => (
                    <div
                      key={alumnus.id}
                      className="flex flex-wrap items-center gap-4 py-3"
                    >
                      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-cyan-300/20 bg-white/5">
                        {alumnus.image_url && (
                          <Image
                            src={alumnus.image_url}
                            alt={alumnus.name}
                            width={56}
                            height={56}
                            unoptimized
                            className="h-full w-full object-cover"
                          />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-white">{alumnus.name}</p>
                        <p className="mt-0.5 text-xs text-[#A7A09A]">
                          {alumnus.batch || "Batch not specified"}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => openAlumniForm(section, alumnus)}
                          className="rounded-lg border border-cyan-300/25 px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-cyan-100 hover:bg-cyan-300/10"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(alumnus)}
                          className="rounded-lg border border-rose-300/25 px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-rose-200 hover:bg-rose-300/10"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="py-6 text-center text-xs text-[#A7A09A]">
                  No alumni in this section yet.
                </p>
              )}
            </section>
          ))}
        </div>
      )}

      {activeSection && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSaveAlumni}
            className="my-8 w-full max-w-xl space-y-4 rounded-2xl border border-cyan-300/25 bg-[#08121c] p-6 shadow-2xl sm:p-8"
          >
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-cyan-300">
                  {activeSection.name}
                </p>
                <h2 className="mt-1 font-display text-2xl font-bold text-white">
                  {editing ? "Edit alumni" : "Add alumni"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveSection(null)}
                aria-label="Close form"
                className="rounded-lg px-3 py-1 text-xl text-[#A7A09A] hover:bg-white/10 hover:text-white"
              >
                ×
              </button>
            </div>

            <label className="block text-xs font-semibold uppercase tracking-wider text-cyan-200">
              Full name *
              <input
                required
                maxLength={120}
                value={name}
                onChange={(event) => setName(event.target.value)}
                className={inputClass}
                placeholder="Alumni name"
              />
            </label>

            <label className="block text-xs font-semibold uppercase tracking-wider text-cyan-200">
              Batch
              <input
                maxLength={32}
                value={batch}
                onChange={(event) => setBatch(event.target.value)}
                className={inputClass}
                placeholder="e.g. 2016–2020"
              />
            </label>

            <label className="block text-xs font-semibold uppercase tracking-wider text-cyan-200">
              LinkedIn profile URL
              <input
                type="url"
                value={linkedinUrl}
                onChange={(event) => setLinkedinUrl(event.target.value)}
                className={inputClass}
                placeholder="https://www.linkedin.com/in/…"
              />
            </label>

            <label className="block text-xs font-semibold uppercase tracking-wider text-cyan-200">
              Photo (JPG, PNG, or WebP · Max 5 MB)
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) =>
                  setPhoto(event.target.files?.[0] ?? null)
                }
                className={`${inputClass} file:mr-3 file:rounded-md file:border-0 file:bg-[#72252B] file:px-3 file:py-2 file:text-xs file:font-semibold file:text-white`}
              />
              {editing && (
                <span className="mt-1 block text-[10px] normal-case tracking-normal text-[#A7A09A]">
                  Leave empty to keep the current photo.
                </span>
              )}
            </label>

            <label className="block text-xs font-semibold uppercase tracking-wider text-cyan-200">
              Short introduction
              <textarea
                rows={3}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                className={inputClass}
                placeholder="Optional"
              />
            </label>

            <div className="flex justify-end gap-3 border-t border-white/10 pt-4">
              <button
                type="button"
                onClick={() => setActiveSection(null)}
                className="rounded-full border border-white/20 px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#A7A09A] hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-full bg-[#72252B] px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-white ring-1 ring-[#C59A60]/50 hover:bg-[#8a2d34] disabled:opacity-60"
              >
                {saving ? "Saving…" : editing ? "Save changes" : "Add alumni"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
