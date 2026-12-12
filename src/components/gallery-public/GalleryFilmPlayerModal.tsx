"use client";

import dynamic from "next/dynamic";
import { ArrowLeft, Download, Film, Play, X } from "lucide-react";
import {
  formatFilmTitle,
  formatGalleryAlbumName,
  type PublicGalleryAlbum,
  type PublicGalleryMedia,
} from "@/lib/gallery-display-utils";

const ReactPlayer = dynamic(() => import("react-player"), { ssr: false });

interface GalleryFilmPlayerModalProps {
  playingVideo: PublicGalleryMedia;
  allVideos: PublicGalleryMedia[];
  albums: PublicGalleryAlbum[];
  downloadUrl?: string | null;
  allowDownload?: boolean;
  onSelectVideo: (video: PublicGalleryMedia) => void;
  onClose: () => void;
}

export default function GalleryFilmPlayerModal({
  playingVideo,
  allVideos,
  albums,
  downloadUrl,
  allowDownload = true,
  onSelectVideo,
  onClose,
}: GalleryFilmPlayerModalProps) {
  const albumLookup = new Map(albums.map((a) => [a.Album_ID, a.Name]));
  const currentAlbumName = playingVideo.Album_ID
    ? albumLookup.get(playingVideo.Album_ID)
    : null;
  const formattedAlbum = currentAlbumName
    ? formatGalleryAlbumName(currentAlbumName)
    : null;
  const title = formatFilmTitle(playingVideo, currentAlbumName);
  const Player = ReactPlayer as any;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Film player: ${title}`}
      className="fixed inset-0 bg-stone-950/97 z-[100] flex flex-col overflow-hidden"
    >
      {/* Top Bar */}
      <div
        className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3 text-white shrink-0 border-b border-white/10"
        style={{ paddingTop: "max(0.75rem, env(safe-area-inset-top, 0px))" }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-semibold cursor-pointer transition-colors shrink-0"
          >
            <ArrowLeft size={14} aria-hidden="true" />
            <span>Back to Gallery</span>
          </button>

          <div className="hidden sm:flex items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/30 text-[10px] font-bold uppercase tracking-[0.14em] text-amber-200 shrink-0">
              <Film size={10} aria-hidden="true" />
              {formattedAlbum || "Film"}
            </span>
            {(!formattedAlbum || title.toLowerCase() !== formattedAlbum.toLowerCase()) && (
              <span className="text-sm font-semibold text-white/90 truncate">
                {title}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {downloadUrl && allowDownload && (
            <button
              type="button"
              onClick={() => window.open(downloadUrl, "_blank", "noopener,noreferrer")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-white/25 text-white text-xs font-semibold hover:bg-white/10 cursor-pointer transition-colors"
            >
              <Download size={14} />
              <span className="hidden sm:inline">Download</span>
            </button>
          )}
          <button
            type="button"
            aria-label="Close video player"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white inline-flex items-center justify-center cursor-pointer transition-colors"
          >
            <X size={20} />
          </button>
        </div>
      </div>

      {/* Main Video Stage */}
      <div className="flex-1 min-h-0 flex flex-col items-center justify-center p-4 sm:p-8 gap-3">
        {/* Mobile Title Display */}
        <div className="sm:hidden flex items-center gap-2 text-center max-w-full px-2">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/20 text-[10px] font-bold uppercase tracking-[0.14em] text-amber-200 shrink-0">
            <Film size={10} aria-hidden="true" />
            {formattedAlbum || "Film"}
          </span>
          {(!formattedAlbum || title.toLowerCase() !== formattedAlbum.toLowerCase()) && (
            <span className="text-xs font-semibold text-white/90 truncate">
              {title}
            </span>
          )}
        </div>

        <div className="w-full max-w-[1120px] aspect-video bg-black rounded-xl overflow-hidden shadow-2xl ring-1 ring-white/10">
          <Player
            url={playingVideo.Url}
            playing={true}
            controls={true}
            width="100%"
            height="100%"
            onEnded={onClose}
            config={{
              youtube: { playerVars: { modestbranding: 1, rel: 0 } },
              vimeo: {
                playerOptions: { byline: false, portrait: false, title: false },
              },
            }}
          />
        </div>
      </div>

      {/* Film Switcher Bar (when multiple films exist) */}
      {allVideos.length > 1 && (
        <div
          className="shrink-0 border-t border-white/10 bg-black/75 backdrop-blur-sm px-4 py-3"
          style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom, 0px))" }}
        >
          <div className="max-w-[1120px] mx-auto flex items-center gap-2 overflow-x-auto justify-start sm:justify-center">
            <span className="text-[10px] uppercase tracking-[0.2em] text-white/45 font-bold mr-1 shrink-0">
              Films
            </span>
            {allVideos.map((v) => {
              const isPlaying = v.Media_ID === playingVideo.Media_ID;
              const vAlbum = v.Album_ID ? albumLookup.get(v.Album_ID) : null;
              const vTitle = formatFilmTitle(v, vAlbum);
              return (
                <button
                  key={v.Media_ID}
                  type="button"
                  onClick={() => onSelectVideo(v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                    isPlaying
                      ? "bg-white text-stone-950"
                      : "bg-white/10 text-white/80 hover:bg-white/20 hover:text-white"
                  }`}
                >
                  <Play size={11} fill="currentColor" aria-hidden="true" />
                  <span className="max-w-[200px] truncate">{vTitle}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
