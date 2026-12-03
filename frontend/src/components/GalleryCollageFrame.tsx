"use client";

import Image from "next/image";
import { useEffect } from "react";
import { FloralCornerSpray } from "@/components/GalleryFloralArt";
import {
  getPublicAssetPath,
  type GalleryCollageLayout,
  type GalleryFrameStyle,
} from "@/lib/api";

export interface GalleryFrameMeta {
  id: GalleryFrameStyle;
  label: string;
  subtitle: string;
  swatchClass: string;
}

export interface GalleryCollageMeta {
  id: GalleryCollageLayout;
  label: string;
  subtitle: string;
  recommendedCount: string;
}

export const FRAME_STYLE_OPTIONS: GalleryFrameMeta[] = [
  {
    id: "none",
    label: "No Frame (Optional · Clean)",
    subtitle: "Upload pure borderless photos without decorative frames",
    swatchClass:
      "border border-dashed border-white/30 bg-[#0b090e]",
  },
  {
    id: "baroque-gold",
    label: "Baroque Gilded Gold",
    subtitle: "Ornate gold double-bevel & corner filigree",
    swatchClass:
      "border-2 border-[#d4af37] bg-gradient-to-br from-[#2a1d10] via-[#120d10] to-[#3c2711]",
  },
  {
    id: "velvet-burgundy",
    label: "Crimson Velvet Shadowbox",
    subtitle: "Oxblood velvet mat & tarnished brass trim",
    swatchClass:
      "border-2 border-[#c59a60] bg-gradient-to-br from-[#52101c] via-[#2b0810] to-[#14070b]",
  },
  {
    id: "midnight-botanical",
    label: "Midnight Floral Vine",
    subtitle: "Deep emerald shadow mat with night roses",
    swatchClass:
      "border-2 border-[#2f5a4a] bg-gradient-to-br from-[#0e1e18] via-[#1a0a12] to-[#28121b]",
  },
  {
    id: "vintage-polaroid",
    label: "Archival Playbill Print",
    subtitle: "Sepia-deckled parchment border & script stamp",
    swatchClass:
      "border-2 border-[#e3d3b6] bg-gradient-to-br from-[#2b2119] via-[#1d1714] to-[#120e0d]",
  },
  {
    id: "noir-gallery",
    label: "Obsidian Museum Matte",
    subtitle: "Smoked charcoal bezel with hairline brass glow",
    swatchClass:
      "border border-[#c59a60]/70 bg-gradient-to-br from-[#121116] via-[#09080c] to-[#171219]",
  },
  {
    id: "arch-proscenium",
    label: "Proscenium Stage Arch",
    subtitle: "Curved velvet arch canopy & theatre gold trim",
    swatchClass:
      "border-2 border-[#8c1d30] bg-gradient-to-br from-[#4b0e19] via-[#17090e] to-[#29170f]",
  },
];

export const COLLAGE_LAYOUT_OPTIONS: GalleryCollageMeta[] = [
  {
    id: "none",
    label: "Standard Grid (No Collage)",
    subtitle: "Shows all uploaded photos cleanly in a full gallery grid",
    recommendedCount: "Any count",
  },
  {
    id: "single-spotlight",
    label: "Single Spotlight",
    subtitle: "Full stage hero still with multi-act switcher",
    recommendedCount: "1+ photos",
  },
  {
    id: "masonry-duo",
    label: "Editorial Split",
    subtitle: "Asymmetric two-column or trio playbill spread",
    recommendedCount: "2–3 photos",
  },
  {
    id: "polaroid-scatter",
    label: "Backstage Polaroid",
    subtitle: "Tilted archival prints pinned across dark velvet",
    recommendedCount: "2–4 photos",
  },
  {
    id: "filmstrip-story",
    label: "Cinema Filmstrip",
    subtitle: "35mm sprocketed sequential rehearsal reel",
    recommendedCount: "2–5 photos",
  },
  {
    id: "grand-triptych",
    label: "Grand Stage Triptych",
    subtitle: "Primary spotlight plate + stacked detail stills",
    recommendedCount: "3+ photos",
  },
  {
    id: "mosaic-grid",
    label: "Atelier Mosaic Quilt",
    subtitle: "Tightly framed bento mosaic grid with gold rules",
    recommendedCount: "3–8 photos",
  },
];

export interface RenderableGalleryPhoto {
  id: string;
  image_url: string;
  caption?: string;
}

export interface RenderableGalleryItem {
  id: string;
  title: string;
  performance_type: string;
  venue: string;
  year: string;
  description?: string;
  frame_style: GalleryFrameStyle;
  collage_layout: GalleryCollageLayout;
  photos: RenderableGalleryPhoto[];
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export function resolveGalleryImageUrl(rawUrl: string): string {
  if (!rawUrl) return getPublicAssetPath("/images/stage-curtain-hero.jpg");
  if (rawUrl.startsWith("/uploads/")) return `${API_BASE}${rawUrl}`;
  if (rawUrl.startsWith("/")) return getPublicAssetPath(rawUrl);
  return rawUrl;
}

function PhotoTile({
  photo,
  alt,
  className = "",
  onClick,
  showCaption = true,
  filmAspect = false,
}: {
  photo: RenderableGalleryPhoto;
  alt: string;
  className?: string;
  onClick?: () => void;
  showCaption?: boolean;
  filmAspect?: boolean;
}) {
  const src = resolveGalleryImageUrl(photo.image_url);
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group/tile relative block overflow-hidden bg-[#0a070b] text-left focus:outline-none ${className}`}
    >
      <Image
        src={src}
        alt={photo.caption || alt}
        width={960}
        height={720}
        unoptimized
        className={`h-full w-full object-cover transition duration-700 group-hover/tile:scale-105 ${
          filmAspect ? "sepia-[0.14] contrast-[1.05]" : ""
        }`}
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#08050a]/80 via-transparent to-transparent opacity-60 transition-opacity duration-300 group-hover/tile:opacity-85" />
      {showCaption && photo.caption && (
        <span className="pointer-events-none absolute right-2.5 bottom-2 left-2.5 truncate font-gallery-serif text-xs italic tracking-wide text-[#f4eadc]/90 drop-shadow">
          {photo.caption}
        </span>
      )}
    </button>
  );
}

function OverflowStrip({
  photos,
  startIndex,
  title,
  onPhotoClick,
}: {
  photos: RenderableGalleryPhoto[];
  startIndex: number;
  title: string;
  onPhotoClick?: (index: number) => void;
}) {
  const extra = photos.slice(startIndex);
  if (extra.length === 0) return null;
  return (
    <div className="mt-2 space-y-1.5">
      <p className="text-[10px] uppercase tracking-[0.18em] text-[#c59a60]/85">
        +{extra.length} More Photo{extra.length === 1 ? "" : "s"} in Section
      </p>
      <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-5">
        {extra.map((photo, idx) => (
          <PhotoTile
            key={photo.id}
            photo={photo}
            alt={`${title} ${startIndex + idx + 1}`}
            showCaption={false}
            onClick={() => onPhotoClick?.(startIndex + idx)}
            className="h-14 w-full rounded border border-white/10"
          />
        ))}
      </div>
    </div>
  );
}

function CollageBody({
  photos,
  layout,
  title,
  onPhotoClick,
  compact,
}: {
  photos: RenderableGalleryPhoto[];
  layout: GalleryCollageLayout;
  title: string;
  onPhotoClick?: (index: number) => void;
  compact: boolean;
}) {
  const list =
    photos.length > 0
      ? photos
      : [{ id: "placeholder", image_url: "/images/stage-curtain-hero.jpg", caption: title }];

  const heightCls = compact ? "h-52" : "h-64 sm:h-72";

  if (layout === "none") {
    if (list.length === 1) {
      return (
        <PhotoTile
          photo={list[0]}
          alt={title}
          onClick={() => onPhotoClick?.(0)}
          className={`w-full rounded-lg ${heightCls}`}
        />
      );
    }
    return (
      <div
        className={`grid gap-2 ${
          list.length === 2 ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-3"
        }`}
      >
        {list.map((photo, idx) => (
          <PhotoTile
            key={photo.id}
            photo={photo}
            alt={`${title} ${idx + 1}`}
            onClick={() => onPhotoClick?.(idx)}
            className={`w-full rounded-lg ${
              list.length === 2
                ? compact
                  ? "h-40"
                  : "h-52"
                : compact
                  ? "h-28"
                  : "h-36 sm:h-40"
            }`}
          />
        ))}
      </div>
    );
  }

  if (layout === "single-spotlight" || list.length === 1) {
    return (
      <div>
        <PhotoTile
          photo={list[0]}
          alt={title}
          onClick={() => onPhotoClick?.(0)}
          className={`w-full rounded-md ${heightCls}`}
        />
        <OverflowStrip
          photos={list}
          startIndex={1}
          title={title}
          onPhotoClick={onPhotoClick}
        />
      </div>
    );
  }

  if (layout === "masonry-duo") {
    if (list.length === 2) {
      return (
        <div className={`grid grid-cols-12 gap-2 ${heightCls}`}>
          <PhotoTile
            photo={list[0]}
            alt={title}
            onClick={() => onPhotoClick?.(0)}
            className="col-span-7 h-full rounded-md border border-[#c59a60]/25"
          />
          <PhotoTile
            photo={list[1]}
            alt={`${title} 2`}
            onClick={() => onPhotoClick?.(1)}
            className="col-span-5 h-full rounded-md border border-[#c59a60]/25"
          />
        </div>
      );
    }
    return (
      <div>
        <div className={`grid grid-cols-2 gap-2 ${heightCls}`}>
          <PhotoTile
            photo={list[0]}
            alt={title}
            onClick={() => onPhotoClick?.(0)}
            className="col-span-1 row-span-2 h-full rounded-md border border-[#c59a60]/25"
          />
          <PhotoTile
            photo={list[1]}
            alt={`${title} 2`}
            onClick={() => onPhotoClick?.(1)}
            className="h-full rounded-md border border-[#c59a60]/25"
          />
          <PhotoTile
            photo={list[2]}
            alt={`${title} 3`}
            onClick={() => onPhotoClick?.(2)}
            className="h-full rounded-md border border-[#c59a60]/25"
          />
        </div>
        <OverflowStrip
          photos={list}
          startIndex={3}
          title={title}
          onPhotoClick={onPhotoClick}
        />
      </div>
    );
  }

  if (layout === "polaroid-scatter") {
    const visible = list.slice(0, 4);
    const tilts = ["-rotate-2", "rotate-2", "-rotate-1", "rotate-3"];
    return (
      <div>
        <div className="grid grid-cols-2 gap-3 rounded-lg bg-[#0d070c]/85 p-3">
          {visible.map((photo, idx) => (
            <div
              key={photo.id}
              className={`relative bg-[#ebe0ce] p-1.5 pb-5 shadow-[0_12px_26px_rgba(0,0,0,0.65)] transition-transform duration-300 hover:z-10 hover:rotate-0 hover:scale-[1.03] ${tilts[idx % tilts.length]}`}
            >
              <span
                aria-hidden="true"
                className="absolute -top-1.5 left-1/2 z-10 h-3 w-3 -translate-x-1/2 rounded-full border border-[#fff2d2]/50 bg-gradient-to-br from-[#f2d085] to-[#7c5321] shadow"
              />
              <PhotoTile
                photo={photo}
                alt={`${title} polaroid ${idx + 1}`}
                showCaption={false}
                onClick={() => onPhotoClick?.(idx)}
                className={compact ? "h-28 w-full" : "h-36 w-full"}
              />
              <p className="mt-1.5 truncate text-center font-gallery-script text-base text-[#2b1419]">
                {photo.caption || `Scene 0${idx + 1}`}
              </p>
            </div>
          ))}
        </div>
        <OverflowStrip
          photos={list}
          startIndex={4}
          title={title}
          onPhotoClick={onPhotoClick}
        />
      </div>
    );
  }

  if (layout === "filmstrip-story") {
    const visible = list.slice(0, 4);
    const sprocketCount = 14;
    return (
      <div>
        <div className="rounded-md border border-[#c59a60]/35 bg-[#09080b] p-2 shadow-inner">
          <div className="mb-1.5 flex justify-between px-1">
            {Array.from({ length: sprocketCount }).map((_, i) => (
              <span
                key={`top-${i}`}
                className="h-1.5 w-2.5 rounded-[2px] border border-[#c59a60]/30 bg-[#1a151c]"
              />
            ))}
          </div>
          <div
            className={`grid gap-1.5 ${
              visible.length === 2
                ? "grid-cols-2"
                : visible.length === 3
                  ? "grid-cols-3"
                  : "grid-cols-2 sm:grid-cols-4"
            }`}
          >
            {visible.map((photo, idx) => (
              <PhotoTile
                key={photo.id}
                photo={photo}
                alt={`${title} frame ${idx + 1}`}
                filmAspect
                onClick={() => onPhotoClick?.(idx)}
                className={`border border-[#c59a60]/25 ${compact ? "h-32" : "h-44"}`}
              />
            ))}
          </div>
          <div className="mt-1.5 flex justify-between px-1">
            {Array.from({ length: sprocketCount }).map((_, i) => (
              <span
                key={`bot-${i}`}
                className="h-1.5 w-2.5 rounded-[2px] border border-[#c59a60]/30 bg-[#1a151c]"
              />
            ))}
          </div>
        </div>
        <OverflowStrip
          photos={list}
          startIndex={4}
          title={title}
          onPhotoClick={onPhotoClick}
        />
      </div>
    );
  }

  if (layout === "grand-triptych") {
    const secondary = list.slice(1, 3);
    return (
      <div>
        <div className={`grid grid-cols-12 gap-2 ${heightCls}`}>
          <PhotoTile
            photo={list[0]}
            alt={title}
            onClick={() => onPhotoClick?.(0)}
            className="col-span-8 h-full rounded-md border border-[#c59a60]/30"
          />
          <div className="col-span-4 grid h-full grid-rows-2 gap-2">
            {secondary.map((photo, idx) => (
              <PhotoTile
                key={photo.id}
                photo={photo}
                alt={`${title} detail ${idx + 2}`}
                onClick={() => onPhotoClick?.(idx + 1)}
                className="h-full rounded-md border border-[#c59a60]/25"
              />
            ))}
          </div>
        </div>
        <OverflowStrip
          photos={list}
          startIndex={3}
          title={title}
          onPhotoClick={onPhotoClick}
        />
      </div>
    );
  }

  // mosaic-grid
  const visible = list.slice(0, 6);
  return (
    <div>
      <div className="grid grid-cols-6 gap-1.5">
        {visible.map((photo, idx) => {
          const spanClass =
            idx === 0
              ? "col-span-4 h-44"
              : idx === 1
                ? "col-span-2 h-44"
                : visible.length <= 4
                  ? "col-span-3 h-32"
                  : "col-span-2 h-28";
          return (
            <PhotoTile
              key={photo.id}
              photo={photo}
              alt={`${title} tile ${idx + 1}`}
              onClick={() => onPhotoClick?.(idx)}
              className={`${spanClass} rounded border border-[#c59a60]/25`}
            />
          );
        })}
      </div>
      <OverflowStrip
        photos={list}
        startIndex={6}
        title={title}
        onPhotoClick={onPhotoClick}
      />
    </div>
  );
}

function getFrameOuterClasses(style: GalleryFrameStyle): string {
  switch (style) {
    case "none":
      return "border border-white/10 bg-[#0d0910]/85 p-3.5 shadow-[0_14px_38px_rgba(0,0,0,0.72)]";
    case "baroque-gold":
      return "border-2 border-[#d4af37]/80 bg-gradient-to-b from-[#1a120c] via-[#120b10] to-[#0b070c] p-3.5 shadow-[0_18px_50px_rgba(0,0,0,0.75),inset_0_0_24px_rgba(212,175,55,0.16)]";
    case "velvet-burgundy":
      return "border-2 border-[#c59a60]/60 bg-gradient-to-b from-[#450d18] via-[#2b0811] to-[#140509] p-4 shadow-[0_18px_50px_rgba(69,13,24,0.45),inset_0_0_28px_rgba(0,0,0,0.65)]";
    case "midnight-botanical":
      return "border border-[#386957]/65 bg-gradient-to-br from-[#0c1b16] via-[#120b13] to-[#1a0a14] p-4 shadow-[0_18px_50px_rgba(0,0,0,0.78),inset_0_0_26px_rgba(47,90,74,0.22)]";
    case "vintage-polaroid":
      return "border border-[#d8c4a0]/55 bg-gradient-to-b from-[#251c16] via-[#1a1310] to-[#120d0c] p-3.5 shadow-[0_18px_45px_rgba(0,0,0,0.72)]";
    case "noir-gallery":
      return "border border-[#c59a60]/35 bg-[#0a080d] p-4 shadow-[0_20px_55px_rgba(0,0,0,0.85)]";
    case "arch-proscenium":
      return "rounded-t-[2.2rem] border-2 border-[#c59a60]/70 bg-gradient-to-b from-[#4d0f1d] via-[#1a0b12] to-[#0b070c] p-4 shadow-[0_20px_55px_rgba(88,18,31,0.5)]";
  }
}

export default function GalleryCollageFrame({
  item,
  onPhotoClick,
  compact = false,
}: {
  item: RenderableGalleryItem;
  onPhotoClick?: (index: number) => void;
  compact?: boolean;
}) {
  const frameOuter = getFrameOuterClasses(item.frame_style);

  return (
    <article
      className={`group relative overflow-hidden rounded-2xl transition duration-500 hover:-translate-y-1 ${frameOuter}`}
    >
      {/* Decorative Corners Depending on Selected Frame */}
      {item.frame_style === "midnight-botanical" && (
        <>
          <FloralCornerSpray className="pointer-events-none -top-3 -left-3 absolute z-10 h-24 w-24 opacity-90 transition-transform duration-500 group-hover:scale-105" />
          <FloralCornerSpray
            mirrorX
            mirrorY
            className="pointer-events-none -right-3 -bottom-3 absolute z-10 h-24 w-24 opacity-85 transition-transform duration-500 group-hover:scale-105"
          />
        </>
      )}

      {item.frame_style === "baroque-gold" && (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-2 left-2 z-10 h-6 w-6 border-t-2 border-l-2 border-[#f2cf84]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-2 right-2 z-10 h-6 w-6 border-t-2 border-r-2 border-[#f2cf84]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-2 left-2 z-10 h-6 w-6 border-b-2 border-l-2 border-[#f2cf84]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-2 bottom-2 z-10 h-6 w-6 border-r-2 border-b-2 border-[#f2cf84]"
          />
        </>
      )}

      {item.frame_style === "arch-proscenium" && (
        <div
          aria-hidden="true"
          className="mb-2 flex items-center justify-center gap-2 border-b border-[#d4af37]/30 pb-1.5 text-[10px] uppercase tracking-[0.34em] text-[#f0cf8c]"
        >
          <span>❦</span>
          <span>Stage Curtain Archive</span>
          <span>❦</span>
        </div>
      )}

      {/* Inner Mat Border */}
      <div
        className={`relative z-[2] overflow-hidden rounded-xl ${
          item.frame_style === "none"
            ? "p-0"
            : item.frame_style === "velvet-burgundy"
              ? "border border-[#e6be7a]/55 bg-[#12060b]/85 p-2"
              : item.frame_style === "vintage-polaroid"
                ? "border border-[#d8c4a0]/40 bg-[#17110e]/90 p-2"
                : "border border-[#c59a60]/30 bg-[#0b080e]/90 p-2"
        }`}
      >
        <CollageBody
          photos={item.photos}
          layout={item.collage_layout}
          title={item.title}
          onPhotoClick={onPhotoClick}
          compact={compact}
        />
      </div>

      {/* Archival Playbill Metadata Plaque */}
      <div className="relative z-[2] mt-4 px-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#d4af37]/40 bg-[#1c0b13]/85 px-3 py-0.5 font-gallery-plaque text-[10px] font-semibold uppercase tracking-[0.2em] text-[#f0cf8c]">
            ✦ {item.year || "Year"}
          </span>
          <span className="rounded-full border border-[#8f1f34]/50 bg-[#2d0c16]/80 px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.16em] text-[#f0c8d2]">
            {item.performance_type || "Stage Craft"}
          </span>
        </div>

        <h3 className="mt-2.5 font-gallery-serif text-2xl font-bold leading-snug tracking-wide text-[#f6ede0]">
          {item.title || "Untitled Production"}
        </h3>

        <p className="mt-1 flex items-center gap-1.5 text-xs uppercase tracking-[0.18em] text-[#c59a60]">
          <span>◎</span>
          <span>{item.venue || "Venue / Place"}</span>
        </p>

        {item.description && (
          <p className="mt-2 line-clamp-2 font-gallery-serif text-base italic leading-relaxed text-[#d7c5ab]/80">
            {item.description}
          </p>
        )}

        <div className="mt-3 flex items-center justify-between border-t border-[#c59a60]/18 pt-2.5 text-[10px] uppercase tracking-[0.2em] text-[#a79585]">
          <span>
            {item.photos.length} {item.photos.length === 1 ? "Frame" : "Frames"}
          </span>
          <span className="text-[#d4af37]/85">Click image to inspect →</span>
        </div>
      </div>
    </article>
  );
}

export function GalleryLightbox({
  item,
  photoIndex,
  onClose,
  onChangeIndex,
}: {
  item: RenderableGalleryItem;
  photoIndex: number;
  onClose: () => void;
  onChangeIndex: (index: number) => void;
}) {
  const photos = item.photos;
  const activePhoto = photos[photoIndex] ?? photos[0];

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight" && photos.length > 1) {
        onChangeIndex((photoIndex + 1) % photos.length);
      }
      if (e.key === "ArrowLeft" && photos.length > 1) {
        onChangeIndex((photoIndex - 1 + photos.length) % photos.length);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, onChangeIndex, photoIndex, photos.length]);

  if (!activePhoto) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${item.title} Gallery Lightbox`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#050307]/92 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-5xl overflow-hidden rounded-3xl border border-[#d4af37]/45 bg-gradient-to-b from-[#160b12] to-[#0a060b] shadow-[0_30px_90px_rgba(0,0,0,0.85)]"
      >
        <FloralCornerSpray className="pointer-events-none -top-4 -left-4 absolute z-10 h-28 w-28 opacity-75" />
        <button
          type="button"
          onClick={onClose}
          aria-label="Close lightbox"
          className="absolute top-4 right-4 z-20 rounded-full border border-[#d4af37]/45 bg-[#0b070c]/85 px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.2em] text-[#f0cf8c] transition hover:bg-[#5e1422]"
        >
          Close ✕
        </button>

        <div className="grid lg:grid-cols-12">
          <div className="relative flex min-h-[340px] items-center justify-center bg-[#070509] p-4 lg:col-span-8 lg:min-h-[520px]">
            <Image
              src={resolveGalleryImageUrl(activePhoto.image_url)}
              alt={activePhoto.caption || item.title}
              width={1400}
              height={980}
              unoptimized
              className="max-h-[70vh] w-auto rounded-xl border border-[#c59a60]/35 object-contain shadow-2xl"
            />

            {photos.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    onChangeIndex(
                      (photoIndex - 1 + photos.length) % photos.length
                    )
                  }
                  aria-label="Previous photo"
                  className="absolute left-4 top-1/2 -translate-y-1/2 rounded-full border border-[#d4af37]/45 bg-[#12090f]/80 px-3 py-2 text-sm text-[#f0cf8c] hover:bg-[#5e1422]"
                >
                  ←
                </button>
                <button
                  type="button"
                  onClick={() => onChangeIndex((photoIndex + 1) % photos.length)}
                  aria-label="Next photo"
                  className="absolute right-4 top-1/2 -translate-y-1/2 rounded-full border border-[#d4af37]/45 bg-[#12090f]/80 px-3 py-2 text-sm text-[#f0cf8c] hover:bg-[#5e1422]"
                >
                  →
                </button>
              </>
            )}
          </div>

          <div className="flex flex-col justify-between border-t border-[#c59a60]/20 p-6 lg:col-span-4 lg:border-t-0 lg:border-l">
            <div>
              <span className="inline-flex rounded-full border border-[#d4af37]/45 bg-[#2a0c15]/80 px-3 py-1 font-gallery-plaque text-[10px] font-semibold uppercase tracking-[0.22em] text-[#f0cf8c]">
                {item.year} · {item.performance_type}
              </span>
              <h2 className="mt-4 font-gallery-serif text-3xl font-bold text-[#f6ede0]">
                {item.title}
              </h2>
              <p className="mt-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#c59a60]">
                ◎ {item.venue}
              </p>

              {activePhoto.caption && (
                <p className="mt-4 rounded-xl border border-[#c59a60]/20 bg-[#120b11] px-4 py-3 font-gallery-serif text-base italic text-[#f0dec4]">
                  “{activePhoto.caption}”
                </p>
              )}

              {item.description && (
                <p className="mt-4 text-sm leading-relaxed text-[#cbbca8]">
                  {item.description}
                </p>
              )}
            </div>

            {photos.length > 1 && (
              <div className="mt-6">
                <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-[#c59a60]">
                  Collage Frames ({photoIndex + 1} / {photos.length})
                </p>
                <div className="grid grid-cols-4 gap-2">
                  {photos.map((p, idx) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onChangeIndex(idx)}
                      className={`overflow-hidden rounded-lg border transition ${
                        idx === photoIndex
                          ? "border-[#f2cf84] ring-2 ring-[#f2cf84]/40"
                          : "border-white/15 opacity-60 hover:opacity-100"
                      }`}
                    >
                      <Image
                        src={resolveGalleryImageUrl(p.image_url)}
                        alt={p.caption || item.title}
                        width={200}
                        height={150}
                        unoptimized
                        className="h-14 w-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
