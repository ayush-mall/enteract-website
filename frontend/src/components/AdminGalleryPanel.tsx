"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import GalleryCollageFrame, {
  COLLAGE_LAYOUT_OPTIONS,
  FRAME_STYLE_OPTIONS,
  resolveGalleryImageUrl,
  type RenderableGalleryItem,
} from "@/components/GalleryCollageFrame";
import {
  createAdminGalleryItem,
  deleteAdminGalleryItem,
  deleteAdminGalleryPhoto,
  fetchAdminGallery,
  updateAdminGalleryItem,
  type GalleryCollageLayout,
  type GalleryFrameStyle,
  type GalleryItem,
  type GalleryPhoto,
} from "@/lib/api";

interface PendingUpload {
  tempId: string;
  file: File;
  previewUrl: string;
  caption: string;
}

const UPLOAD_CHUNK_SIZE = 5;

const fieldClass =
  "mt-1.5 w-full rounded-xl border border-cyan-400/25 bg-[#050c14] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-300 focus:outline-none";

export default function AdminGalleryPanel() {
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<string | null>(null);
  const [studioOpen, setStudioOpen] = useState(false);
  const [editing, setEditing] = useState<GalleryItem | null>(null);
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // Free-text metadata fields
  const [title, setTitle] = useState("");
  const [performanceType, setPerformanceType] = useState("");
  const [venue, setVenue] = useState("");
  const [year, setYear] = useState("");
  const [description, setDescription] = useState("");
  const [sortOrder, setSortOrder] = useState("1");

  // Optional Frame & Collage selections (defaults to "none")
  const [frameStyle, setFrameStyle] = useState<GalleryFrameStyle>("none");
  const [collageLayout, setCollageLayout] =
    useState<GalleryCollageLayout>("none");

  // Unlimited photo management for existing + newly queued uploads
  const [existingPhotos, setExistingPhotos] = useState<GalleryPhoto[]>([]);
  const [removedPhotoIds, setRemovedPhotoIds] = useState<string[]>([]);
  const [pendingUploads, setPendingUploads] = useState<PendingUpload[]>([]);

  const pendingUrlsRef = useRef<string[]>([]);
  useEffect(() => {
    pendingUrlsRef.current = pendingUploads.map((p) => p.previewUrl);
  }, [pendingUploads]);

  useEffect(() => {
    return () => {
      pendingUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  const loadGallery = useCallback(async () => {
    setLoading(true);
    try {
      setItems(await fetchAdminGallery());
    } catch (error) {
      setBanner({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Failed to load gallery records.",
      });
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

  function clearPendingUploads(list: PendingUpload[]) {
    list.forEach((p) => URL.revokeObjectURL(p.previewUrl));
  }

  function openCreateStudio() {
    clearPendingUploads(pendingUploads);
    setFormError(null);
    setUploadProgress(null);
    setEditing(null);
    setTitle("");
    setPerformanceType("");
    setVenue("");
    setYear(String(new Date().getFullYear()));
    setDescription("");
    setSortOrder("1");
    setFrameStyle("none");
    setCollageLayout("none");
    setExistingPhotos([]);
    setRemovedPhotoIds([]);
    setPendingUploads([]);
    setStudioOpen(true);
  }

  function openEditStudio(item: GalleryItem) {
    clearPendingUploads(pendingUploads);
    setFormError(null);
    setUploadProgress(null);
    setEditing(item);
    setTitle(item.title);
    setPerformanceType(item.performance_type);
    setVenue(item.venue);
    setYear(item.year);
    setDescription(item.description);
    setSortOrder(String(item.sort_order));
    setFrameStyle(item.frame_style || "none");
    setCollageLayout(item.collage_layout || "none");
    setExistingPhotos(item.photos);
    setRemovedPhotoIds([]);
    setPendingUploads([]);
    setStudioOpen(true);
  }

  function closeStudio() {
    clearPendingUploads(pendingUploads);
    setPendingUploads([]);
    setFormError(null);
    setUploadProgress(null);
    setStudioOpen(false);
  }

  function handleSelectImages(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setFormError(null);
    const nextBatch: PendingUpload[] = files.map((file) => ({
      tempId: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      file,
      previewUrl: URL.createObjectURL(file),
      caption: "",
    }));

    setPendingUploads((prev) => [...prev, ...nextBatch]);
    e.target.value = "";
  }

  function removePendingPhoto(tempId: string) {
    setPendingUploads((prev) => {
      const target = prev.find((p) => p.tempId === tempId);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((p) => p.tempId !== tempId);
    });
  }

  function movePendingPhoto(index: number, dir: -1 | 1) {
    const nextIdx = index + dir;
    if (nextIdx < 0 || nextIdx >= pendingUploads.length) return;
    setPendingUploads((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(nextIdx, 0, moved);
      return copy;
    });
  }

  function markExistingPhotoRemoved(photoId: string) {
    if (existingPhotos.length + pendingUploads.length <= 1) {
      setFormError(
        "At least one photo must remain in this section (add more photos first or delete the section)."
      );
      return;
    }
    setExistingPhotos((prev) => prev.filter((p) => p.id !== photoId));
    setRemovedPhotoIds((prev) => [...prev, photoId]);
  }

  const livePreviewItem: RenderableGalleryItem = useMemo(() => {
    const combinedPhotos = [
      ...existingPhotos.map((p) => ({
        id: p.id,
        image_url: p.image_url,
        caption: p.caption,
      })),
      ...pendingUploads.map((p, idx) => ({
        id: p.tempId,
        image_url: p.previewUrl,
        caption: p.caption || `Upload #${idx + 1}`,
      })),
    ];

    return {
      id: editing?.id || "preview-gallery",
      title: title.trim() || "Stage Spotlight Production",
      performance_type: performanceType.trim() || "Nukkad Natak / Stage Play",
      venue: venue.trim() || "NIT Durgapur Quad",
      year: year.trim() || "2026",
      description: description.trim(),
      frame_style: frameStyle,
      collage_layout: collageLayout,
      photos: combinedPhotos,
    };
  }, [
    collageLayout,
    description,
    editing?.id,
    existingPhotos,
    frameStyle,
    pendingUploads,
    performanceType,
    title,
    venue,
    year,
  ]);

  function buildMetadataFormData(batch: PendingUpload[], includeRemovedIds: boolean) {
    const fd = new FormData();
    fd.append("title", title.trim());
    fd.append("performance_type", performanceType.trim());
    fd.append("venue", venue.trim());
    fd.append("year", year.trim());
    fd.append("description", description.trim());
    fd.append("frame_style", frameStyle || "none");
    fd.append("collage_layout", collageLayout || "none");
    fd.append("sort_order", String(Number(sortOrder) || 1));

    if (includeRemovedIds && removedPhotoIds.length > 0) {
      fd.append("remove_photo_ids", JSON.stringify(removedPhotoIds));
    }
    if (batch.length > 0) {
      fd.append(
        "photo_captions",
        JSON.stringify(batch.map((p) => p.caption.trim()))
      );
      batch.forEach((p) => {
        fd.append("images", p.file);
      });
    }
    return fd;
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBanner(null);
    setFormError(null);
    setUploadProgress(null);

    if (
      !title.trim() ||
      !performanceType.trim() ||
      !venue.trim() ||
      !year.trim()
    ) {
      setFormError(
        "Title, performance type, place/venue, and year are required."
      );
      return;
    }

    if (existingPhotos.length + pendingUploads.length === 0) {
      setFormError("Please select at least one image to upload.");
      return;
    }

    setSaving(true);
    try {
      const totalNew = pendingUploads.length;

      if (editing) {
        if (totalNew <= UPLOAD_CHUNK_SIZE) {
          if (totalNew > 0) {
            setUploadProgress(`Uploading ${totalNew} photo(s)...`);
          }
          const fd = buildMetadataFormData(pendingUploads, true);
          await updateAdminGalleryItem(editing.id, fd);
        } else {
          const totalBatches = Math.ceil(totalNew / UPLOAD_CHUNK_SIZE);
          for (let i = 0; i < totalNew; i += UPLOAD_CHUNK_SIZE) {
            const batchNum = Math.floor(i / UPLOAD_CHUNK_SIZE) + 1;
            const chunk = pendingUploads.slice(i, i + UPLOAD_CHUNK_SIZE);
            setUploadProgress(
              `Uploading batch ${batchNum} of ${totalBatches} (${Math.min(i + UPLOAD_CHUNK_SIZE, totalNew)}/${totalNew} photos)...`
            );
            const fd = buildMetadataFormData(chunk, i === 0);
            await updateAdminGalleryItem(editing.id, fd);
          }
        }

        setBanner({
          type: "success",
          text: `Updated "${title.trim()}" (${year.trim()} · ${venue.trim()}) with all uploaded photos.`,
        });
      } else {
        const firstChunk = pendingUploads.slice(0, UPLOAD_CHUNK_SIZE);
        const totalBatches = Math.max(
          1,
          Math.ceil(totalNew / UPLOAD_CHUNK_SIZE)
        );
        setUploadProgress(
          totalBatches > 1
            ? `Uploading batch 1 of ${totalBatches} (${firstChunk.length}/${totalNew} photos)...`
            : `Uploading ${totalNew} photo(s)...`
        );

        const created = await createAdminGalleryItem(
          buildMetadataFormData(firstChunk, false)
        );

        for (let i = UPLOAD_CHUNK_SIZE; i < totalNew; i += UPLOAD_CHUNK_SIZE) {
          const batchNum = Math.floor(i / UPLOAD_CHUNK_SIZE) + 1;
          const chunk = pendingUploads.slice(i, i + UPLOAD_CHUNK_SIZE);
          setUploadProgress(
            `Uploading batch ${batchNum} of ${totalBatches} (${Math.min(i + UPLOAD_CHUNK_SIZE, totalNew)}/${totalNew} photos)...`
          );
          await updateAdminGalleryItem(
            created.id,
            buildMetadataFormData(chunk, false)
          );
        }

        setBanner({
          type: "success",
          text: `Uploaded ${totalNew} photo${totalNew === 1 ? "" : "s"} under "${title.trim()}" (${year.trim()} · ${venue.trim()}).`,
        });
      }

      closeStudio();
      await loadGallery();
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : "Failed to upload gallery photos.";
      setFormError(msg);
      setBanner({ type: "error", text: msg });
    } finally {
      setSaving(false);
      setUploadProgress(null);
    }
  }

  async function handleDeleteItem(item: GalleryItem) {
    if (
      !window.confirm(
        `Delete gallery section "${item.title}" (${item.year}) and all ${item.photos.length} photos?`
      )
    ) {
      return;
    }
    setBanner(null);
    try {
      await deleteAdminGalleryItem(item.id);
      setBanner({
        type: "success",
        text: `Deleted "${item.title}" from gallery.`,
      });
      await loadGallery();
    } catch (error) {
      setBanner({
        type: "error",
        text:
          error instanceof Error ? error.message : "Failed to delete section.",
      });
    }
  }

  async function handleQuickDeletePhoto(item: GalleryItem, photo: GalleryPhoto) {
    if (item.photos.length <= 1) {
      setBanner({
        type: "error",
        text: "Cannot remove the only photo; delete the section or upload more photos first.",
      });
      return;
    }
    if (!window.confirm("Remove this single photo from the section?")) return;
    setBanner(null);
    try {
      await deleteAdminGalleryPhoto(item.id, photo.id);
      setBanner({ type: "success", text: "Photo removed from section." });
      await loadGallery();
    } catch (error) {
      setBanner({
        type: "error",
        text:
          error instanceof Error ? error.message : "Failed to remove photo.",
      });
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#F1E7D8]">
            Gallery &amp; Collage Studio
          </h1>
          <p className="mt-1 text-sm text-[#A7A09A]">
            Upload as many photos as you want under any section (Title, What
            They Performed, Place / Venue, and Year). Frames &amp; collages are
            completely optional.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateStudio}
          className="rounded-full bg-[#72252B] px-6 py-3 text-xs font-bold uppercase tracking-[0.2em] text-[#F1E7D8] ring-1 ring-[#C59A60]/60 transition hover:bg-[#8a2d34]"
        >
          + Upload Photos / New Section
        </button>
      </div>

      {/* Feedback Banner */}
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

      {/* Upload & Optional Frame/Collage Studio */}
      {studioOpen && (
        <div className="rounded-2xl border border-[#C59A60]/40 bg-[#08101a] p-6 shadow-[0_20px_70px_rgba(0,0,0,0.65)]">
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-cyan-300">
                {editing
                  ? "Add More Photos / Update Section"
                  : "Upload Photos to Gallery Section"}
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold text-[#F1E7D8]">
                {editing
                  ? `Adding to "${editing.title}" (${editing.photos.length} existing)`
                  : "Create Section & Upload Photos"}
              </h2>
            </div>
            <button
              type="button"
              onClick={closeStudio}
              className="rounded-full border border-white/15 px-3 py-1.5 text-xs text-[#A7A09A] hover:text-white"
            >
              Cancel ✕
            </button>
          </div>

          {/* Quick-Switch to Add Photos Directly Under an Existing Section */}
          {!editing && items.length > 0 && (
            <div className="mt-4 rounded-xl border border-cyan-400/20 bg-[#050c14] p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-cyan-300">
                Or click an existing section below to add more photos directly into it:
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {items.map((existing) => (
                  <button
                    key={existing.id}
                    type="button"
                    onClick={() => openEditStudio(existing)}
                    className="rounded-full border border-[#C59A60]/35 bg-[#120b14] px-3 py-1 text-xs text-[#f0cf8c] transition hover:border-cyan-300 hover:bg-cyan-950/30"
                  >
                    + Add to &ldquo;{existing.title}&rdquo; ({existing.year} ·{" "}
                    {existing.photos.length} photos)
                  </button>
                ))}
              </div>
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="mt-6 grid gap-8 xl:grid-cols-12"
          >
            {/* Left Column: Details + Photo Queue + Optional Frame/Collage */}
            <div className="space-y-6 xl:col-span-7">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold uppercase tracking-[0.18em] text-cyan-200">
                    Section / Production Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Aarohan Stage Play / Awaz Nukkad Natak"
                    className={fieldClass}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-[0.18em] text-cyan-200">
                    What They Performed (Free Text) *
                  </label>
                  <input
                    type="text"
                    required
                    value={performanceType}
                    onChange={(e) => setPerformanceType(e.target.value)}
                    placeholder="Write e.g. Nukkad Natak, Stage Play, Monoact, Mime..."
                    className={fieldClass}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-[0.18em] text-cyan-200">
                    Place / Venue (Free Text) *
                  </label>
                  <input
                    type="text"
                    required
                    value={venue}
                    onChange={(e) => setVenue(e.target.value)}
                    placeholder="Write e.g. Main Academic Quad, SAC Auditorium..."
                    className={fieldClass}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-[0.18em] text-cyan-200">
                    Year *
                  </label>
                  <input
                    type="text"
                    required
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                    placeholder="e.g. 2026 or 2024-25"
                    className={fieldClass}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-[0.18em] text-cyan-200">
                    Display Order
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={999}
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value)}
                    className={fieldClass}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold uppercase tracking-[0.18em] text-cyan-200">
                    Story / Notes (Optional)
                  </label>
                  <textarea
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Describe the performance, theme, crowd moment, or crew behind these photographs..."
                    className={fieldClass}
                  />
                </div>
              </div>

              {/* Unlimited Multi-Image Upload Queue */}
              <div className="rounded-2xl border border-dashed border-cyan-400/35 bg-[#050c14] p-4">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan-200">
                      Upload Photos ({existingPhotos.length + pendingUploads.length} selected · unlimited)
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#A7A09A]">
                      Select as many JPG, PNG, or WebP images as you want. Click
                      + Add Photos repeatedly to keep adding more.
                    </p>
                  </div>
                  <label className="cursor-pointer rounded-full border border-[#C59A60]/55 bg-[#72252B] px-4 py-2 text-center text-xs font-bold uppercase tracking-[0.16em] text-[#F1E7D8] transition hover:bg-[#8a2d34]">
                    + Add Photos
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/*"
                      multiple
                      onChange={handleSelectImages}
                      className="hidden"
                    />
                  </label>
                </div>

                {/* Existing Photos (when editing / adding to section) */}
                {existingPhotos.length > 0 && (
                  <div className="mt-4 space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#C59A60]">
                      Already Uploaded in This Section ({existingPhotos.length})
                    </p>
                    <div className="grid max-h-56 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                      {existingPhotos.map((photo, idx) => (
                        <div
                          key={photo.id}
                          className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#0b1520] p-2"
                        >
                          <Image
                            src={resolveGalleryImageUrl(photo.image_url)}
                            alt={photo.caption || `Saved photo ${idx + 1}`}
                            width={80}
                            height={64}
                            unoptimized
                            className="h-14 w-16 shrink-0 rounded-lg object-cover"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs text-white/90">
                              {photo.caption || `Photo #${idx + 1}`}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => markExistingPhotoRemoved(photo.id)}
                            className="rounded-lg border border-rose-400/35 px-2 py-1 text-[11px] text-rose-200 hover:bg-rose-950/40"
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Newly Queued Photos */}
                {pendingUploads.length > 0 && (
                  <div className="mt-4 space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
                      Ready to Upload ({pendingUploads.length})
                    </p>
                    <div className="grid max-h-64 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2">
                      {pendingUploads.map((item, idx) => (
                        <div
                          key={item.tempId}
                          className="flex items-center gap-2.5 rounded-xl border border-cyan-400/20 bg-[#0b1520] p-2"
                        >
                          <Image
                            src={item.previewUrl}
                            alt={`Pending upload ${idx + 1}`}
                            width={80}
                            height={64}
                            unoptimized
                            className="h-14 w-16 shrink-0 rounded-lg object-cover"
                          />
                          <div className="min-w-0 flex-1 space-y-1">
                            <input
                              type="text"
                              value={item.caption}
                              onChange={(e) => {
                                const val = e.target.value;
                                setPendingUploads((prev) =>
                                  prev.map((p) =>
                                    p.tempId === item.tempId
                                      ? { ...p, caption: val }
                                      : p
                                  )
                                );
                              }}
                              placeholder={`Photo #${idx + 1} caption (optional)`}
                              className="w-full rounded-lg border border-white/10 bg-[#050c14] px-2.5 py-1 text-xs text-white focus:border-cyan-300 focus:outline-none"
                            />
                            <div className="flex items-center gap-1.5 text-[10px]">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => movePendingPhoto(idx, -1)}
                                className="rounded border border-white/10 px-1.5 py-0.5 text-[#A7A09A] disabled:opacity-35"
                              >
                                ↑
                              </button>
                              <button
                                type="button"
                                disabled={idx === pendingUploads.length - 1}
                                onClick={() => movePendingPhoto(idx, 1)}
                                className="rounded border border-white/10 px-1.5 py-0.5 text-[#A7A09A] disabled:opacity-35"
                              >
                                ↓
                              </button>
                              <button
                                type="button"
                                onClick={() => removePendingPhoto(item.tempId)}
                                className="ml-auto rounded border border-rose-400/30 px-2 py-0.5 text-rose-200 hover:bg-rose-950/40"
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Optional Frame Style Selector */}
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C59A60]">
                  Frame Style (Optional — leave as &ldquo;No Frame&rdquo; to upload directly)
                </p>
                <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {FRAME_STYLE_OPTIONS.map((opt) => {
                    const selected = frameStyle === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setFrameStyle(opt.id)}
                        className={`flex items-start gap-3 rounded-xl border p-3 text-left transition ${
                          selected
                            ? "border-[#f2cf84] bg-[#1a1017] ring-1 ring-[#f2cf84]/50"
                            : "border-white/10 bg-[#050c14] hover:border-white/25"
                        }`}
                      >
                        <span
                          className={`mt-0.5 h-8 w-8 shrink-0 rounded-lg ${opt.swatchClass}`}
                        />
                        <span className="min-w-0">
                          <span className="block text-xs font-bold text-[#F1E7D8]">
                            {opt.label}
                          </span>
                          <span className="mt-0.5 block text-[11px] leading-snug text-[#A7A09A]">
                            {opt.subtitle}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Optional Collage Layout Selector */}
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C59A60]">
                  Collage Layout (Optional — &ldquo;Standard Grid&rdquo; displays every photo directly)
                </p>
                <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {COLLAGE_LAYOUT_OPTIONS.map((opt) => {
                    const selected = collageLayout === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setCollageLayout(opt.id)}
                        className={`rounded-xl border p-3 text-left transition ${
                          selected
                            ? "border-cyan-300 bg-cyan-950/30 ring-1 ring-cyan-300/40"
                            : "border-white/10 bg-[#050c14] hover:border-white/25"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#F1E7D8]">
                            {opt.label}
                          </span>
                          <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-cyan-200">
                            {opt.recommendedCount}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] leading-snug text-[#A7A09A]">
                          {opt.subtitle}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Inline Validation / Upload Feedback */}
              {formError && (
                <div className="rounded-xl border border-rose-400/50 bg-rose-950/50 px-4 py-3 text-sm text-rose-200">
                  {formError}
                </div>
              )}
              {uploadProgress && (
                <div className="rounded-xl border border-cyan-400/40 bg-cyan-950/40 px-4 py-3 text-xs uppercase tracking-[0.18em] text-cyan-200">
                  {uploadProgress}
                </div>
              )}

              <div className="flex flex-wrap justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={closeStudio}
                  className="rounded-xl border border-white/15 px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#A7A09A] hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-[#72252B] px-6 py-2.5 text-xs font-bold uppercase tracking-[0.2em] text-[#F1E7D8] ring-1 ring-[#C59A60]/60 transition hover:bg-[#8a2d34] disabled:opacity-60"
                >
                  {saving
                    ? "Uploading..."
                    : editing
                      ? "Save & Upload Photos"
                      : "Publish to Gallery"}
                </button>
              </div>
            </div>

            {/* Right Column: Live Preview */}
            <div className="xl:col-span-5">
              <div className="sticky top-24 space-y-3 rounded-2xl border border-[#C59A60]/30 bg-[#07050a] p-4">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#C59A60]">
                    Live Gallery Preview
                  </span>
                  <span className="rounded-full bg-[#1d0b14] px-2.5 py-0.5 text-[10px] text-[#f0cf8c]">
                    {livePreviewItem.photos.length} Photo
                    {livePreviewItem.photos.length === 1 ? "" : "s"}
                  </span>
                </div>
                <GalleryCollageFrame item={livePreviewItem} compact />
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Published Gallery Sections List */}
      <div className="rounded-2xl border border-cyan-400/20 bg-[#0b1520] p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-xl font-bold text-[#F1E7D8]">
            Published Gallery Sections ({items.length})
          </h2>
        </div>

        {loading ? (
          <div className="grid gap-6 md:grid-cols-2">
            <div className="h-44 animate-pulse rounded-2xl border border-white/10 bg-[#07101a]" />
            <div className="h-44 animate-pulse rounded-2xl border border-white/10 bg-[#07101a]" />
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-xl border border-white/10 bg-[#07101a] p-10 text-center text-sm text-[#A7A09A]">
            No gallery sections published yet. Click{" "}
            <span className="text-[#C59A60]">
              + Upload Photos / New Section
            </span>{" "}
            to publish the first event gallery.
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            {items.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#07101a] p-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="inline-block rounded-full border border-[#C59A60]/40 bg-[#1a0b12] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#f0cf8c]">
                        {item.year} · {item.performance_type}
                      </span>
                      <h3 className="mt-2 font-display text-lg font-bold text-white">
                        {item.title}
                      </h3>
                      <p className="text-xs text-[#C59A60]">{item.venue}</p>
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => openEditStudio(item)}
                        className="rounded-lg border border-emerald-400/40 bg-emerald-950/30 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-900/40"
                      >
                        + Add Photos
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteItem(item)}
                        className="rounded-lg border border-rose-400/35 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-950/40"
                      >
                        Delete
                      </button>
                    </div>
                  </div>

                  <p className="mt-2 text-[11px] text-[#A7A09A]">
                    Frame:{" "}
                    <span className="text-[#F1E7D8]">
                      {item.frame_style === "none"
                        ? "None (Clean)"
                        : item.frame_style}
                    </span>{" "}
                    · Collage:{" "}
                    <span className="text-[#F1E7D8]">
                      {item.collage_layout === "none"
                        ? "Standard Grid"
                        : item.collage_layout}
                    </span>{" "}
                    ·{" "}
                    <span className="text-cyan-200">
                      {item.photos.length} photo
                      {item.photos.length === 1 ? "" : "s"}
                    </span>
                  </p>

                  {/* Photo Strip */}
                  <div className="mt-3 grid grid-cols-4 gap-2">
                    {item.photos.map((photo) => (
                      <div
                        key={photo.id}
                        className="group relative overflow-hidden rounded-lg border border-white/10 bg-[#050c14]"
                      >
                        <Image
                          src={resolveGalleryImageUrl(photo.image_url)}
                          alt={photo.caption || item.title}
                          width={200}
                          height={150}
                          unoptimized
                          className="h-16 w-full object-cover"
                        />
                        {item.photos.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleQuickDeletePhoto(item, photo)}
                            title="Remove photo"
                            className="absolute top-1 right-1 hidden rounded bg-black/75 px-1.5 py-0.5 text-[10px] text-rose-200 group-hover:block"
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
