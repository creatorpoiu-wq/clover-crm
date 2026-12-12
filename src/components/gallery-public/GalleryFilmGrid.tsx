"use client";

import { useState } from "react";
import { Clapperboard, Clock, Film, Play } from "lucide-react";
import {
  formatFilmDuration,
  formatFilmTitle,
  formatGalleryAlbumName,
  formatMediaCount,
  type PublicGalleryAlbum,
  type PublicGalleryMedia,
} from "@/lib/gallery-display-utils";

interface GalleryFilmGridProps {
  videos: PublicGalleryMedia[];
  albums: PublicGalleryAlbum[];
  fallbackPosterUrl?: string | null;
  onPlayVideo: (video: PublicGalleryMedia) => void;
  compactSectionHeader?: boolean;
  onViewAllFilmsTab?: () => void;
}

function FilmCard({
  video,
  albumName,
  fallbackPosterUrl,
  onPlay,
}: {
  video: PublicGalleryMedia;
  albumName?: string | null;
  fallbackPosterUrl?: string | null;
  onPlay: () => void;
}) {
  const [posterFailed, setPosterFailed] = useState(false);
  const posterSrc = !posterFailed
    ? video.Thumbnail_Url || fallbackPosterUrl || null
    : fallbackPosterUrl && video.Thumbnail_Url && fallbackPosterUrl !== video.Thumbnail_Url
      ? fallbackPosterUrl
      : null;

  const title = formatFilmTitle(video, albumName);
  const formattedAlbum = albumName ? formatGalleryAlbumName(albumName) : null;
  const durationLabel = formatFilmDuration(video.Duration);

  return (
    <article
      onClick={onPlay}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onPlay();
        }
      }}
      role="button"
      tabIndex={0}
      aria-label={`Play film: ${title}`}
      className="group cursor-pointer rounded-xl overflow-hidden bg-white border border-stone-200/90 shadow-xs hover:shadow-md hover:border-stone-300 transition-all flex flex-col focus:outline-none focus:ring-2 focus:ring-stone-900 focus:ring-offset-2"
    >
      {/* 16:9 Cinema Frame */}
      <div className="relative aspect-video overflow-hidden bg-stone-950">
        {posterSrc ? (
          <img
            src={posterSrc}
            alt={title}
            loading="lazy"
            onError={() => setPosterFailed(true)}
            className="w-full h-full object-cover opacity-90 transition-transform duration-700 group-hover:scale-105 group-hover:opacity-100"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-stone-900 via-stone-800 to-stone-950 flex items-center justify-center">
            <Clapperboard size={42} className="text-white/15" aria-hidden="true" />
          </div>
        )}

        {/* Editorial Scrim */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-black/30 group-hover:from-black/60 group-hover:via-black/10 transition-colors" />

        {/* Top Left: Unmistakable Film & Category Badges */}
        <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5 z-10">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-stone-950/80 backdrop-blur-md border border-white/15 text-[10px] font-bold uppercase tracking-[0.16em] text-white">
            <Film size={11} className="text-amber-300" aria-hidden="true" />
            Film
          </span>
          {formattedAlbum && (
            <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-white/90 backdrop-blur-md text-[10px] font-bold uppercase tracking-[0.14em] text-stone-900">
              {formattedAlbum}
            </span>
          )}
        </div>

        {/* Top Right: Optional Duration Badge */}
        {durationLabel && (
          <div className="absolute top-3 right-3 z-10">
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-black/75 backdrop-blur-sm text-[11px] font-semibold tabular-nums text-white">
              <Clock size={11} aria-hidden="true" />
              {durationLabel}
            </span>
          </div>
        )}

        {/* Center: Frosted Editorial Play Button */}
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5">
          <div className="w-15 h-15 sm:w-16 sm:h-16 rounded-full bg-white/95 group-hover:bg-white flex items-center justify-center shadow-2xl ring-4 ring-white/25 transition-transform duration-300 group-hover:scale-110">
            <Play size={22} fill="#1c1917" className="text-stone-900 ml-0.5" />
          </div>
          <span className="px-3 py-1 rounded-full bg-black/55 backdrop-blur-md text-[10px] font-bold uppercase tracking-[0.2em] text-white/95 opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
            Watch Film
          </span>
        </div>
      </div>

      {/* Editorial Card Footer */}
      <div className="px-4 py-3.5 bg-white flex items-center justify-between gap-3">
        <div className="min-w-0">
          {formattedAlbum && title.toLowerCase() !== formattedAlbum.toLowerCase() ? (
            <>
              <p className="text-sm font-bold text-stone-900 truncate m-0">{title}</p>
              <p className="text-[11px] uppercase tracking-[0.14em] text-stone-400 font-semibold mt-0.5 m-0">
                {formattedAlbum}
              </p>
            </>
          ) : (
            <p className="text-xs uppercase tracking-[0.16em] text-stone-700 font-bold truncate m-0">
              {formattedAlbum || title}
            </p>
          )}
        </div>
        <span className="shrink-0 inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-[0.14em] text-stone-700 group-hover:text-stone-950 transition-colors">
          <Play size={11} fill="currentColor" aria-hidden="true" />
          Play
        </span>
      </div>
    </article>
  );
}

export default function GalleryFilmGrid({
  videos,
  albums,
  fallbackPosterUrl,
  onPlayVideo,
  compactSectionHeader = false,
  onViewAllFilmsTab,
}: GalleryFilmGridProps) {
  const albumLookup = new Map(albums.map((a) => [a.Album_ID, a.Name]));

  if (videos.length === 0) {
    return (
      <div className="py-24 text-center">
        <Film size={36} className="mx-auto mb-3 text-stone-300" />
        <p className="text-sm text-stone-500 font-medium">
          No films available in this section.
        </p>
      </div>
    );
  }

  return (
    <section
      aria-label="Gallery films"
      className={compactSectionHeader ? "max-w-[1440px] mx-auto pt-14 mt-10 border-t border-stone-200/80" : "max-w-[1440px] mx-auto py-4"}
    >
      <div className="flex flex-wrap items-end justify-between gap-3 mb-6 px-1">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-stone-400 mb-1">
            Motion & Cinema
          </p>
          <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-stone-900 m-0">
            Featured Films{" "}
            <span className="text-stone-400 font-semibold text-sm ml-1">
              ({formatMediaCount(videos.length, "Film", "Films")})
            </span>
          </h2>
        </div>

        {compactSectionHeader && onViewAllFilmsTab && (
          <button
            type="button"
            onClick={onViewAllFilmsTab}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-stone-300 bg-white hover:bg-stone-900 hover:text-white hover:border-stone-900 text-stone-700 text-xs font-bold uppercase tracking-[0.14em] transition-colors cursor-pointer"
          >
            <Film size={12} aria-hidden="true" />
            Open Films View
          </button>
        )}
      </div>

      <div
        className={`grid grid-cols-1 ${
          videos.length === 1
            ? "max-w-3xl mx-auto"
            : videos.length === 2
              ? "md:grid-cols-2"
              : "sm:grid-cols-2 lg:grid-cols-3"
        } gap-5 sm:gap-6`}
      >
        {videos.map((video) => (
          <FilmCard
            key={video.Media_ID}
            video={video}
            albumName={video.Album_ID ? albumLookup.get(video.Album_ID) : null}
            fallbackPosterUrl={fallbackPosterUrl}
            onPlay={() => onPlayVideo(video)}
          />
        ))}
      </div>
    </section>
  );
}
