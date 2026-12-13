"use client";

import type { RefObject } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Heart,
  Pause,
  Play,
  ShoppingBag,
  MessageSquare,
  X,
} from "lucide-react";
import {
  formatGalleryAlbumName,
  type PublicGalleryAlbum,
  type PublicGalleryMedia,
} from "@/lib/gallery-display-utils";

interface GalleryLightboxModalProps {
  slug: string;
  photos: PublicGalleryMedia[];
  albums: PublicGalleryAlbum[];
  lightboxIndex: number;
  favorites: number[];
  enableProofing?: boolean;
  allowDownload?: boolean;
  watermarkEnabled?: boolean;
  watermarkText?: string;
  proofingNotes?: Record<string, string>;
  isProofingLocked?: boolean;
  onSaveProofingNote?: (mediaId: number, note: string) => Promise<void> | void;
  isSlideshowPlaying: boolean;
  activeThumbRef: RefObject<HTMLButtonElement | null>;
  onSelectIndex: (index: number) => void;
  onToggleSlideshow: () => void;
  onToggleFavorite: (mediaId: number, e?: React.MouseEvent) => void;
  onDownloadSingle: (photo: PublicGalleryMedia, e?: React.MouseEvent) => void;
  onClose: () => void;
  onTouchStart: (e: React.TouchEvent) => void;
  onTouchEnd: (e: React.TouchEvent) => void;
}

export default function GalleryLightboxModal({
  slug,
  photos,
  albums,
  lightboxIndex,
  favorites,
  enableProofing,
  allowDownload = true,
  watermarkEnabled = false,
  watermarkText = "PROOF",
  proofingNotes = {},
  isProofingLocked = false,
  onSaveProofingNote,
  isSlideshowPlaying,
  activeThumbRef,
  onSelectIndex,
  onToggleSlideshow,
  onToggleFavorite,
  onDownloadSingle,
  onClose,
  onTouchStart,
  onTouchEnd,
}: GalleryLightboxModalProps) {
  const activePhoto = photos[lightboxIndex];
  if (!activePhoto) return null;

  const isFavorited = favorites.includes(activePhoto.Media_ID);
  const albumMatch = activePhoto.Album_ID
    ? albums.find((a) => a.Album_ID === activePhoto.Album_ID)
    : null;
  const albumLabel = albumMatch ? formatGalleryAlbumName(albumMatch.Name) : null;

  const goPrev = () => {
    onSelectIndex(lightboxIndex > 0 ? lightboxIndex - 1 : photos.length - 1);
  };
  const goNext = () => {
    onSelectIndex(lightboxIndex < photos.length - 1 ? lightboxIndex + 1 : 0);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Photo lightbox"
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      className="fixed inset-0 bg-stone-950/97 z-[100] flex flex-col overflow-hidden"
    >
      {/* Top Bar */}
      <div
        className="flex items-center justify-between gap-2 px-3.5 sm:px-6 py-3 text-white shrink-0 border-b border-white/10"
        style={{ paddingTop: "max(0.75rem, env(safe-area-inset-top, 0px))" }}
      >
        {/* Left: Counter & Album Category */}
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="text-xs font-bold text-white/85 tabular-nums shrink-0">
            {lightboxIndex + 1} / {photos.length}
          </span>
          {albumLabel && (
            <span className="hidden xs:inline-flex items-center px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-[10px] font-bold uppercase tracking-[0.14em] text-white/90 truncate">
              {albumLabel}
            </span>
          )}
          {activePhoto.File_Name && (
            <span className="hidden lg:inline text-xs text-white/45 truncate">
              {activePhoto.File_Name}
            </span>
          )}
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {photos.length > 1 && (
            <button
              type="button"
              onClick={onToggleSlideshow}
              title={isSlideshowPlaying ? "Pause slideshow" : "Play slideshow"}
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full border text-xs font-semibold cursor-pointer transition-colors ${
                isSlideshowPlaying
                  ? "bg-white text-stone-950 border-white"
                  : "border-white/25 bg-transparent text-white hover:bg-white/10"
              }`}
            >
              {isSlideshowPlaying ? <Pause size={13} /> : <Play size={13} />}
              <span className="hidden md:inline">
                {isSlideshowPlaying ? "Pause" : "Slideshow"}
              </span>
            </button>
          )}

          {enableProofing && (
            <button
              type="button"
              onClick={(e) => onToggleFavorite(activePhoto.Media_ID, e)}
              aria-pressed={isFavorited}
              title={isFavorited ? "Remove from favorites" : "Add to favorites"}
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full border text-xs font-semibold cursor-pointer transition-colors ${
                isFavorited
                  ? "border-rose-400/60 bg-rose-500/20 text-rose-100"
                  : "border-white/25 bg-transparent text-white hover:bg-white/10"
              }`}
            >
              <Heart
                size={14}
                fill={isFavorited ? "#f43f5e" : "none"}
                color={isFavorited ? "#f43f5e" : "white"}
              />
              <span className="hidden sm:inline">
                {isFavorited ? "Favorited" : "Favorite"}
              </span>
            </button>
          )}

          <Link
            href={`/gallery/${slug}/store?photoId=${activePhoto.Media_ID}`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white text-stone-950 hover:bg-stone-200 text-xs font-bold tracking-wide transition-colors shrink-0"
          >
            <ShoppingBag size={13} aria-hidden="true" />
            <span>Order Print</span>
          </Link>

          {allowDownload && (
            <button
              type="button"
              onClick={(e) => onDownloadSingle(activePhoto, e)}
              title="Download photo"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full border border-white/25 bg-transparent text-white text-xs font-semibold cursor-pointer hover:bg-white/10"
            >
              <Download size={14} />
              <span className="hidden md:inline">Download</span>
            </button>
          )}

          <button
            type="button"
            aria-label="Close lightbox"
            onClick={onClose}
            className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer transition-colors"
          >
            <X size={20} />
          </button>
        </div>
      </div>

      {/* Image Stage */}
      <div className="relative flex-1 min-h-0 flex items-center justify-center px-3 sm:px-16 py-4">
        {photos.length > 1 && (
          <button
            type="button"
            aria-label="Previous photo"
            onClick={goPrev}
            className="absolute left-2 sm:left-4 z-10 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer transition-colors"
          >
            <ChevronLeft size={22} />
          </button>
        )}

        <div
          className="relative max-h-full max-w-full flex items-center justify-center overflow-hidden"
          onContextMenu={watermarkEnabled ? (e) => e.preventDefault() : undefined}
        >
          <img
            src={activePhoto.Url}
            alt={activePhoto.Caption || activePhoto.File_Name || ""}
            draggable={!watermarkEnabled}
            className="max-h-[calc(100dvh-11rem)] max-w-full object-contain select-none"
          />
          {watermarkEnabled && (
            <div
              aria-hidden="true"
              className="pointer-events-none select-none absolute inset-0 flex items-center justify-center overflow-hidden"
            >
              <div className="grid grid-cols-2 gap-16 -rotate-24 opacity-35">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <span
                    key={idx}
                    className="text-white text-sm sm:text-lg font-bold tracking-[0.28em] uppercase drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)] whitespace-nowrap"
                  >
                    {watermarkText || "PROOF"}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {photos.length > 1 && (
          <button
            type="button"
            aria-label="Next photo"
            onClick={goNext}
            className="absolute right-2 sm:right-4 z-10 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer transition-colors"
          >
            <ChevronRight size={22} />
          </button>
        )}
      </div>

      {/* Caption + Proofing Comment + Bottom Filmstrip */}
      <div
        className="shrink-0 border-t border-white/10 bg-black/75 backdrop-blur-sm px-4 pt-2.5"
        style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom, 0px))" }}
      >
        {enableProofing && onSaveProofingNote && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (isProofingLocked) return;
              const formEl = e.currentTarget;
              const inputEl = formEl.elements.namedItem("proofingNote") as HTMLInputElement | null;
              if (inputEl) {
                onSaveProofingNote(activePhoto.Media_ID, inputEl.value);
              }
            }}
            className="max-w-xl mx-auto mb-2.5 flex items-center gap-2"
          >
            <MessageSquare size={14} className="text-white/55 shrink-0" />
            <input
              key={activePhoto.Media_ID}
              name="proofingNote"
              type="text"
              defaultValue={proofingNotes[String(activePhoto.Media_ID)] || ""}
              disabled={isProofingLocked}
              placeholder={
                isProofingLocked
                  ? "Proofing locked"
                  : "Leave a note for the studio (e.g. retouch request or crop)..."
              }
              className="flex-1 bg-white/10 border border-white/20 rounded-full px-3 py-1.5 text-xs text-white placeholder:text-white/50 focus:outline-none focus:border-white/50 disabled:opacity-60"
            />
            {!isProofingLocked && (
              <button
                type="submit"
                className="px-3 py-1.5 rounded-full bg-white text-black text-[11px] font-bold uppercase tracking-wider cursor-pointer border-0 hover:bg-stone-200"
              >
                Save Note
              </button>
            )}
          </form>
        )}

        {activePhoto.Caption && (
          <p className="text-center text-xs sm:text-sm text-white/85 mb-2.5 max-w-2xl mx-auto">
            {activePhoto.Caption}
          </p>
        )}

        {photos.length > 1 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 justify-start sm:justify-center">
            {photos.map((p, idx) => {
              const isCurrent = idx === lightboxIndex;
              return (
                <button
                  key={p.Media_ID}
                  ref={isCurrent ? activeThumbRef : null}
                  type="button"
                  aria-label={`View photo ${idx + 1}`}
                  onClick={() => onSelectIndex(idx)}
                  className={`w-12 h-12 sm:w-14 sm:h-14 rounded overflow-hidden shrink-0 border-2 transition-all cursor-pointer ${
                    isCurrent
                      ? "border-white opacity-100 scale-105"
                      : "border-transparent opacity-45 hover:opacity-80"
                  }`}
                >
                  <img
                    src={p.Thumbnail_Url || p.Url}
                    alt=""
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
