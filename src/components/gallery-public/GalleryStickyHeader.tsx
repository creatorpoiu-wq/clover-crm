"use client";

import Link from "next/link";
import {
  Columns3,
  Download,
  Film,
  Heart,
  Image as ImageIcon,
  LayoutGrid,
  MonitorPlay,
  Share2,
  ShoppingBag,
  Smartphone,
  Square,
} from "lucide-react";
import {
  formatGalleryAlbumName,
  type GalleryLayoutMode,
  type GalleryViewMode,
  type PublicGalleryAlbum,
  type PublicGalleryMedia,
} from "@/lib/gallery-display-utils";

interface GalleryStickyHeaderProps {
  slug: string;
  collectionTitle: string;
  companyName?: string;
  hasPhotos: boolean;
  hasVideos: boolean;
  totalPhotosCount: number;
  totalVideosCount: number;
  visiblePhotosCount: number;
  viewMode: GalleryViewMode;
  onSelectViewMode: (mode: GalleryViewMode) => void;
  layoutMode: GalleryLayoutMode;
  onSelectLayoutMode: (mode: GalleryLayoutMode) => void;
  visibleAlbums: PublicGalleryAlbum[];
  allMedia: PublicGalleryMedia[];
  activeAlbumId: number | "all";
  onSelectAlbum: (albumId: number | "all") => void;
  enableProofing?: boolean;
  allowDownload?: boolean;
  favoritesCount: number;
  showFavoritesOnly: boolean;
  onToggleFavoritesOnly: () => void;
  onOpenDownloadModal: () => void;
  onOpenShareModal: () => void;
  onOpenInstallModal?: () => void;
  onStartSlideshow: () => void;
}

export default function GalleryStickyHeader({
  slug,
  collectionTitle,
  companyName,
  hasPhotos,
  hasVideos,
  totalPhotosCount,
  totalVideosCount,
  visiblePhotosCount,
  viewMode,
  onSelectViewMode,
  layoutMode,
  onSelectLayoutMode,
  visibleAlbums,
  allMedia,
  activeAlbumId,
  onSelectAlbum,
  enableProofing,
  allowDownload = true,
  favoritesCount,
  showFavoritesOnly,
  onToggleFavoritesOnly,
  onOpenDownloadModal,
  onOpenShareModal,
  onOpenInstallModal,
  onStartSlideshow,
}: GalleryStickyHeaderProps) {
  const totalAllCount = totalPhotosCount + totalVideosCount;

  return (
    <header
      id="gallery-content"
      className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-stone-200/90 shadow-[0_1px_12px_rgba(15,23,42,0.04)]"
    >
      {/* Primary Sticky Row: Couple Title, Photos/Films Switcher, Print Store & Tools */}
      <div
        className="max-w-[2000px] mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5"
        style={{ paddingTop: "max(0.75rem, env(safe-area-inset-top, 0px))" }}
      >
        {/* Left: Collection & Studio Attribution */}
        <div className="flex flex-col min-w-0">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="text-left group cursor-pointer focus:outline-none"
            title="Scroll to cover"
          >
            <span className="block font-extrabold text-sm sm:text-base tracking-[0.12em] text-stone-900 uppercase truncate group-hover:text-stone-600 transition-colors">
              {collectionTitle}
            </span>
            {companyName && (
              <span className="block text-[10px] tracking-[0.22em] text-stone-400 uppercase mt-0.5 truncate">
                {companyName}
              </span>
            )}
          </button>
        </div>

        {/* Center: Unmistakable Photos | Films Mode Switcher */}
        {hasPhotos && hasVideos && (
          <div
            role="tablist"
            aria-label="Gallery media type"
            className="inline-flex items-center rounded-full bg-stone-100 p-1 border border-stone-200/90 order-3 sm:order-2 w-full sm:w-auto justify-center"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "photos"}
              onClick={() => onSelectViewMode("photos")}
              className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold tracking-wide transition-all cursor-pointer ${
                viewMode === "photos"
                  ? "bg-stone-900 text-white shadow-sm"
                  : "text-stone-600 hover:text-stone-950"
              }`}
            >
              <ImageIcon size={13} aria-hidden="true" />
              <span>Photos</span>
              <span
                className={`ml-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums leading-none ${
                  viewMode === "photos"
                    ? "bg-white/20 text-white"
                    : "bg-stone-200/80 text-stone-600"
                }`}
              >
                {totalPhotosCount}
              </span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "films"}
              onClick={() => onSelectViewMode("films")}
              className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold tracking-wide transition-all cursor-pointer ${
                viewMode === "films"
                  ? "bg-stone-900 text-white shadow-sm"
                  : "text-stone-600 hover:text-stone-950"
              }`}
            >
              <Film size={13} aria-hidden="true" />
              <span>Films</span>
              <span
                className={`ml-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums leading-none ${
                  viewMode === "films"
                    ? "bg-white/20 text-white"
                    : "bg-stone-200/80 text-stone-600"
                }`}
              >
                {totalVideosCount}
              </span>
            </button>
          </div>
        )}

        {/* Right: Layout Mode, Print Store CTA & Utility Icons */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 order-2 sm:order-3">
          {/* Layout Mode Switcher (Desktop Photos only) */}
          {viewMode === "photos" && visiblePhotosCount > 0 && (
            <div className="hidden lg:inline-flex items-center rounded-full bg-stone-100 p-0.5 border border-stone-200">
              <button
                type="button"
                title="Masonry layout"
                aria-label="Masonry layout"
                aria-pressed={layoutMode === "masonry"}
                onClick={() => onSelectLayoutMode("masonry")}
                className={`w-8 h-7 rounded-full inline-flex items-center justify-center transition-colors cursor-pointer ${
                  layoutMode === "masonry"
                    ? "bg-white text-stone-900 shadow-xs"
                    : "text-stone-500 hover:text-stone-800"
                }`}
              >
                <Columns3 size={14} />
              </button>
              <button
                type="button"
                title="Uniform grid"
                aria-label="Uniform grid"
                aria-pressed={layoutMode === "grid"}
                onClick={() => onSelectLayoutMode("grid")}
                className={`w-8 h-7 rounded-full inline-flex items-center justify-center transition-colors cursor-pointer ${
                  layoutMode === "grid"
                    ? "bg-white text-stone-900 shadow-xs"
                    : "text-stone-500 hover:text-stone-800"
                }`}
              >
                <LayoutGrid size={14} />
              </button>
              <button
                type="button"
                title="Editorial showcase"
                aria-label="Editorial showcase"
                aria-pressed={layoutMode === "editorial"}
                onClick={() => onSelectLayoutMode("editorial")}
                className={`w-8 h-7 rounded-full inline-flex items-center justify-center transition-colors cursor-pointer ${
                  layoutMode === "editorial"
                    ? "bg-white text-stone-900 shadow-xs"
                    : "text-stone-500 hover:text-stone-800"
                }`}
              >
                <Square size={13} />
              </button>
            </div>
          )}

          {/* Print Store CTA (Visible on all viewports) */}
          <Link
            href={`/gallery/${slug}/store`}
            className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-full text-[11px] font-bold tracking-[0.12em] uppercase bg-stone-900 text-white hover:bg-stone-800 transition-colors shrink-0"
          >
            <ShoppingBag size={13} aria-hidden="true" />
            <span className="hidden xs:inline sm:inline">Print Store</span>
            <span className="xs:hidden sm:hidden">Store</span>
          </Link>

          <div className="flex items-center gap-0.5 text-stone-600">
            {enableProofing && (
              <button
                type="button"
                onClick={onToggleFavoritesOnly}
                aria-label="Toggle favorites filter"
                aria-pressed={showFavoritesOnly}
                title="Favorites"
                className={`inline-flex items-center justify-center gap-1 h-9 px-2.5 rounded-full transition-colors cursor-pointer ${
                  showFavoritesOnly
                    ? "text-rose-600 bg-rose-50 font-bold"
                    : "hover:bg-stone-100 hover:text-stone-900"
                }`}
              >
                <Heart size={16} fill={showFavoritesOnly ? "#e11d48" : "none"} />
                {favoritesCount > 0 && (
                  <span className="text-xs font-bold tabular-nums">{favoritesCount}</span>
                )}
              </button>
            )}

            {allowDownload && (
              <button
                type="button"
                onClick={onOpenDownloadModal}
                aria-label="Download gallery"
                title="Download Options"
                className="inline-flex items-center justify-center w-9 h-9 rounded-full hover:bg-stone-100 hover:text-stone-900 cursor-pointer transition-colors"
              >
                <Download size={17} />
              </button>
            )}

            <button
              type="button"
              onClick={onOpenShareModal}
              aria-label="Share gallery"
              title="Share Gallery"
              className="inline-flex items-center justify-center w-9 h-9 rounded-full hover:bg-stone-100 hover:text-stone-900 cursor-pointer transition-colors"
            >
              <Share2 size={17} />
            </button>

            {onOpenInstallModal && (
              <button
                type="button"
                onClick={onOpenInstallModal}
                aria-label="Save Gallery App"
                title="Save Gallery App to Phone"
                className="inline-flex items-center justify-center w-9 h-9 rounded-full hover:bg-stone-100 hover:text-stone-900 cursor-pointer transition-colors"
              >
                <Smartphone size={16} />
              </button>
            )}

            {viewMode === "photos" && visiblePhotosCount > 0 && (
              <button
                type="button"
                onClick={onStartSlideshow}
                aria-label="Play slideshow"
                title="Play Slideshow"
                className="hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-full hover:bg-stone-100 hover:text-stone-900 cursor-pointer transition-colors"
              >
                <MonitorPlay size={17} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Sticky Category Filter Bar */}
      {visibleAlbums.length > 0 && (
        <nav
          id="gallery-album-nav"
          aria-label="Gallery categories"
          className="border-t border-stone-100 bg-stone-50/85 px-4 sm:px-6 lg:px-8"
        >
          <div className="max-w-[2000px] mx-auto flex items-center justify-start sm:justify-center gap-2 sm:gap-2.5 overflow-x-auto py-2.5 no-scrollbar">
            {visibleAlbums.length > 1 && (
              <button
                type="button"
                onClick={() => onSelectAlbum("all")}
                aria-current={activeAlbumId === "all" ? "page" : undefined}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[11px] uppercase tracking-[0.14em] whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                  activeAlbumId === "all"
                    ? "bg-stone-900 text-white font-bold shadow-xs"
                    : "bg-white text-stone-600 border border-stone-200/80 hover:border-stone-400 hover:text-stone-900 font-semibold"
                }`}
              >
                <span>All</span>
                <span
                  className={`text-[10px] tabular-nums ${
                    activeAlbumId === "all" ? "text-white/75" : "text-stone-400"
                  }`}
                >
                  {totalAllCount}
                </span>
              </button>
            )}

            {visibleAlbums.map((album) => {
              const isCurrent = activeAlbumId === album.Album_ID;
              const albumItems = allMedia.filter((m) => m.Album_ID === album.Album_ID);
              const albumHasVideos = albumItems.some((m) => m.Media_Type === "video");
              const albumHasPhotos = albumItems.some((m) => m.Media_Type === "photo");
              const isFilmOnly = albumHasVideos && !albumHasPhotos;
              const displayName = formatGalleryAlbumName(album.Name);

              return (
                <button
                  key={album.Album_ID}
                  type="button"
                  onClick={() => onSelectAlbum(album.Album_ID)}
                  aria-current={isCurrent ? "page" : undefined}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[11px] uppercase tracking-[0.14em] whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                    isCurrent
                      ? "bg-stone-900 text-white font-bold shadow-xs"
                      : "bg-white text-stone-600 border border-stone-200/80 hover:border-stone-400 hover:text-stone-900 font-semibold"
                  }`}
                >
                  {isFilmOnly && (
                    <Film
                      size={11}
                      aria-hidden="true"
                      className={isCurrent ? "text-amber-300" : "text-amber-600"}
                    />
                  )}
                  <span>{displayName}</span>
                  <span
                    className={`text-[10px] tabular-nums ${
                      isCurrent ? "text-white/75" : "text-stone-400"
                    }`}
                  >
                    {albumItems.length}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </header>
  );
}
