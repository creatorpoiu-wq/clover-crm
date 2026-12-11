"use client";

import { useState, useMemo } from "react";
import {
  Check,
  CheckSquare,
  Film,
  FolderInput,
  Heart,
  Image as ImageIcon,
  Plus,
  Sparkles,
  Square,
  Star,
  Trash2,
  UploadCloud,
  Video,
} from "lucide-react";
import {
  formatGalleryAlbumTitle,
  formatMediaCount,
} from "@/lib/gallery-display-utils";
import type { ManagerAlbum, ManagerMedia } from "./GalleryAlbumSidebar";

export interface ProofingItemSummary {
  count: number;
  clients: string[];
}

type GridFilter = "all" | "photos" | "films" | "proofing" | "starred";

interface GalleryMediaGridProps {
  albums: ManagerAlbum[];
  selectedAlbumId: number | "all";
  currentAlbumMedia: ManagerMedia[];
  coverImage?: string | null;
  selectedMediaIds: number[];
  starredMediaIds: number[];
  proofingByMediaId: Map<number, ProofingItemSummary>;
  bulkMoveTarget: string;
  isBulkWorking: boolean;
  isDraggingFiles: boolean;
  onDragFilesStateChange: (dragging: boolean) => void;
  onDropFiles: (files: FileList) => void;
  onToggleSelectMedia: (mediaId: number, e?: React.MouseEvent) => void;
  onToggleSelectAllVisible: (visibleIds: number[]) => void;
  onClearSelection: () => void;
  onBulkMove: (targetAlbumIdStr: string) => void;
  onBulkDelete: () => void;
  onMoveSingleMedia: (mediaId: number, targetAlbumId: number) => void;
  onToggleStarMedia: (mediaId: number, e?: React.MouseEvent) => void;
  onSetCoverImage: (url: string) => void;
  onDeleteSingleMedia: (mediaId: number) => void;
  onOpenEditMedia: (item: ManagerMedia) => void;
  onOpenUploadModal: () => void;
}

export default function GalleryMediaGrid({
  albums,
  selectedAlbumId,
  currentAlbumMedia,
  coverImage,
  selectedMediaIds,
  starredMediaIds,
  proofingByMediaId,
  bulkMoveTarget,
  isBulkWorking,
  isDraggingFiles,
  onDragFilesStateChange,
  onDropFiles,
  onToggleSelectMedia,
  onToggleSelectAllVisible,
  onClearSelection,
  onBulkMove,
  onBulkDelete,
  onMoveSingleMedia,
  onToggleStarMedia,
  onSetCoverImage,
  onDeleteSingleMedia,
  onOpenEditMedia,
  onOpenUploadModal,
}: GalleryMediaGridProps) {
  const [gridFilter, setGridFilter] = useState<GridFilter>("all");
  const [openMoveMenuMediaId, setOpenMoveMenuMediaId] = useState<number | null>(null);

  const albumNameLookup = useMemo(
    () => new Map(albums.map((a) => [a.Album_ID, formatGalleryAlbumTitle(a.Name)])),
    [albums]
  );

  const activeAlbumTitle =
    selectedAlbumId === "all"
      ? "All Media"
      : albumNameLookup.get(selectedAlbumId) || "Album";

  const photoCountInAlbum = useMemo(
    () => currentAlbumMedia.filter((m) => m.Media_Type !== "video").length,
    [currentAlbumMedia]
  );
  const videoCountInAlbum = useMemo(
    () => currentAlbumMedia.filter((m) => m.Media_Type === "video").length,
    [currentAlbumMedia]
  );
  const proofingCountInAlbum = useMemo(
    () => currentAlbumMedia.filter((m) => proofingByMediaId.has(m.Media_ID)).length,
    [currentAlbumMedia, proofingByMediaId]
  );
  const starredCountInAlbum = useMemo(
    () => currentAlbumMedia.filter((m) => starredMediaIds.includes(m.Media_ID)).length,
    [currentAlbumMedia, starredMediaIds]
  );

  const displayedMedia = useMemo(() => {
    return currentAlbumMedia.filter((item) => {
      if (gridFilter === "photos") return item.Media_Type !== "video";
      if (gridFilter === "films") return item.Media_Type === "video";
      if (gridFilter === "proofing") return proofingByMediaId.has(item.Media_ID);
      if (gridFilter === "starred") return starredMediaIds.includes(item.Media_ID);
      return true;
    });
  }, [currentAlbumMedia, gridFilter, proofingByMediaId, starredMediaIds]);

  const showFilterRow =
    currentAlbumMedia.length > 0 &&
    ((photoCountInAlbum > 0 && videoCountInAlbum > 0) ||
      proofingCountInAlbum > 0 ||
      starredCountInAlbum > 0);

  const allVisibleSelected =
    displayedMedia.length > 0 &&
    displayedMedia.every((m) => selectedMediaIds.includes(m.Media_ID));

  return (
    <div
      className={`flex-1 min-w-0 w-full transition-all rounded-2xl ${
        isDraggingFiles ? "ring-2 ring-teal-600 ring-offset-2 bg-teal-50/40" : ""
      }`}
      onDragOver={(e) => {
        e.preventDefault();
        onDragFilesStateChange(true);
      }}
      onDragLeave={() => onDragFilesStateChange(false)}
      onDrop={(e) => {
        e.preventDefault();
        onDragFilesStateChange(false);
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          onDropFiles(e.dataTransfer.files);
        }
      }}
      onClick={() => {
        if (openMoveMenuMediaId !== null) setOpenMoveMenuMediaId(null);
      }}
    >
      {/* Album Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 truncate m-0">
            {activeAlbumTitle}
          </h2>
          <span className="px-2.5 py-0.5 rounded-full bg-slate-200/80 text-slate-700 text-xs font-bold tabular-nums shrink-0">
            {formatMediaCount(displayedMedia.length, "item", "items")}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {displayedMedia.length > 0 && (
            <button
              type="button"
              onClick={() =>
                onToggleSelectAllVisible(displayedMedia.map((m) => m.Media_ID))
              }
              className="btn-outline px-3 py-1.5 text-xs inline-flex items-center gap-1.5"
            >
              {allVisibleSelected ? <CheckSquare size={14} /> : <Square size={14} />}
              {allVisibleSelected ? "Deselect All" : "Select All"}
            </button>
          )}

          <button
            type="button"
            onClick={onOpenUploadModal}
            className="inline-flex items-center gap-1.5 bg-teal-700 hover:bg-teal-800 text-white px-3.5 py-2 rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            <UploadCloud size={15} /> Upload / Add Media
          </button>
        </div>
      </div>

      {/* Subtle Media Type & Status Filter Chips */}
      {showFilterRow && (
        <div className="flex flex-wrap items-center gap-1.5 mb-4">
          <button
            type="button"
            onClick={() => setGridFilter("all")}
            className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
              gridFilter === "all"
                ? "bg-slate-900 text-white border-slate-900"
                : "bg-white text-slate-600 border-slate-200 hover:border-slate-300"
            }`}
          >
            All ({currentAlbumMedia.length})
          </button>

          {photoCountInAlbum > 0 && videoCountInAlbum > 0 && (
            <>
              <button
                type="button"
                onClick={() => setGridFilter("photos")}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                  gridFilter === "photos"
                    ? "bg-slate-900 text-white border-slate-900"
                    : "bg-white text-slate-600 border-slate-200 hover:border-slate-300"
                }`}
              >
                <ImageIcon size={12} /> Photos ({photoCountInAlbum})
              </button>
              <button
                type="button"
                onClick={() => setGridFilter("films")}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                  gridFilter === "films"
                    ? "bg-slate-900 text-white border-slate-900"
                    : "bg-white text-slate-600 border-slate-200 hover:border-slate-300"
                }`}
              >
                <Film size={12} /> Films ({videoCountInAlbum})
              </button>
            </>
          )}

          {proofingCountInAlbum > 0 && (
            <button
              type="button"
              onClick={() => setGridFilter("proofing")}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                gridFilter === "proofing"
                  ? "bg-rose-600 text-white border-rose-600"
                  : "bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100"
              }`}
            >
              <Heart size={11} fill="currentColor" /> Client Picks ({proofingCountInAlbum})
            </button>
          )}

          {starredCountInAlbum > 0 && (
            <button
              type="button"
              onClick={() => setGridFilter("starred")}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                gridFilter === "starred"
                  ? "bg-amber-500 text-slate-950 border-amber-500"
                  : "bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100"
              }`}
            >
              <Star size={11} fill="currentColor" /> Starred ({starredCountInAlbum})
            </button>
          )}
        </div>
      )}

      {/* Bulk Selection Bar */}
      {selectedMediaIds.length > 0 && (
        <div className="crm-card p-3 mb-4 bg-slate-900 text-white border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs font-bold">
            <span className="px-2.5 py-1 rounded-full bg-teal-600 text-white tabular-nums">
              {selectedMediaIds.length} selected
            </span>
            <button
              type="button"
              onClick={onClearSelection}
              className="text-slate-300 hover:text-white underline cursor-pointer"
            >
              Clear
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {albums.length > 0 && (
              <div className="flex items-center gap-1.5">
                <FolderInput size={14} className="text-slate-400" />
                <select
                  aria-label="Move selected media to album"
                  value={bulkMoveTarget}
                  disabled={isBulkWorking}
                  onChange={(e) => onBulkMove(e.target.value)}
                  className="bg-slate-800 border border-slate-700 text-white text-xs rounded-lg px-2.5 py-1.5 outline-none"
                >
                  <option value="">Move to album...</option>
                  {albums.map((a) => (
                    <option key={a.Album_ID} value={a.Album_ID}>
                      {formatGalleryAlbumTitle(a.Name)}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              type="button"
              disabled={isBulkWorking}
              onClick={onBulkDelete}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              <Trash2 size={13} /> Delete ({selectedMediaIds.length})
            </button>
          </div>
        </div>
      )}

      {/* Empty State / Dropzone */}
      {currentAlbumMedia.length === 0 ? (
        <div
          onClick={onOpenUploadModal}
          className="crm-card border-2 border-dashed border-slate-300 hover:border-teal-600 p-10 sm:p-16 text-center cursor-pointer transition-colors"
        >
          <div className="w-14 h-14 rounded-2xl bg-teal-50 text-teal-700 flex items-center justify-center mx-auto mb-4">
            <UploadCloud size={28} />
          </div>
          <h3 className="text-base sm:text-lg font-bold text-slate-900 mb-1">
            Drop photos or videos here to upload
          </h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto mb-5">
            Upload multiple files in parallel directly to R2, or add external links from Google Drive, YouTube, or Vimeo.
          </p>
          <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-bold">
            <Plus size={14} /> Select Files or Paste URL
          </span>
        </div>
      ) : displayedMedia.length === 0 ? (
        <div className="crm-card p-10 text-center">
          <p className="text-sm font-semibold text-slate-600 mb-3">
            No items match the current filter in {activeAlbumTitle}.
          </p>
          <button
            type="button"
            onClick={() => setGridFilter("all")}
            className="btn-outline px-3.5 py-1.5 text-xs"
          >
            Show All Items
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3.5">
          {displayedMedia.map((item) => {
            const isSelected = selectedMediaIds.includes(item.Media_ID);
            const isStarred = starredMediaIds.includes(item.Media_ID);
            const isCover = Boolean(coverImage && coverImage === item.Url);
            const isVideo = item.Media_Type === "video";
            const proofingInfo = proofingByMediaId.get(item.Media_ID);
            const isMoveMenuOpen = openMoveMenuMediaId === item.Media_ID;
            const itemAlbumName = item.Album_ID ? albumNameLookup.get(item.Album_ID) : null;

            return (
              <div
                key={item.Media_ID}
                onClick={() => onOpenEditMedia(item)}
                className={`group relative rounded-xl bg-slate-200 cursor-pointer border-2 transition-all ${
                  isVideo ? "aspect-video" : "aspect-square"
                } ${
                  isSelected
                    ? "border-teal-600 ring-2 ring-teal-500/30"
                    : "border-transparent hover:border-slate-300"
                } ${isMoveMenuOpen ? "z-30" : ""}`}
              >
                {/* Clipped Media Surface */}
                <div className="absolute inset-0 rounded-[10px] overflow-hidden">
                  <img
                    src={item.Thumbnail_Url || item.Url}
                    alt={item.File_Name || ""}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />

                  {isVideo && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/25 pointer-events-none">
                      <div className="w-10 h-10 rounded-full bg-black/70 text-white flex items-center justify-center shadow-lg">
                        <Video size={18} />
                      </div>
                    </div>
                  )}

                  {/* Filename / Album Footer on Hover */}
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent px-2.5 pt-7 pb-2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                    <p className="text-[11px] font-medium text-white truncate m-0">
                      {item.Caption || item.File_Name || (isVideo ? "Film" : "Photo")}
                    </p>
                    {selectedAlbumId === "all" && itemAlbumName && (
                      <p className="text-[10px] text-white/75 truncate m-0">
                        {itemAlbumName}
                      </p>
                    )}
                  </div>
                </div>

                {/* Top-Left: Select Checkbox + Media Type Badge */}
                <div className="absolute top-2 left-2 flex items-center gap-1 z-10">
                  <button
                    type="button"
                    aria-label={isSelected ? "Deselect item" : "Select item"}
                    onClick={(e) => onToggleSelectMedia(item.Media_ID, e)}
                    className={`w-7 h-7 rounded-lg flex items-center justify-center transition-all cursor-pointer ${
                      isSelected
                        ? "bg-teal-600 text-white opacity-100 shadow-xs"
                        : "bg-black/50 text-white opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 hover:bg-black/75"
                    }`}
                  >
                    {isSelected ? <Check size={14} /> : <Square size={14} />}
                  </button>

                  <span
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider backdrop-blur-xs pointer-events-none ${
                      isVideo
                        ? "bg-indigo-950/80 text-indigo-100"
                        : "bg-black/55 text-white/95"
                    }`}
                  >
                    {isVideo ? <Film size={10} /> : <ImageIcon size={10} />}
                    <span className="hidden sm:inline">{isVideo ? "Film" : "Photo"}</span>
                  </span>
                </div>

                {/* Bottom-Left: Cover, Client Proofing & Studio Star Status Badges */}
                <div className="absolute bottom-2 left-2 flex flex-wrap items-center gap-1 z-10 pointer-events-none group-hover:opacity-0 transition-opacity">
                  {isCover && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-extrabold uppercase tracking-wider shadow-xs">
                      <Sparkles size={10} /> Cover
                    </span>
                  )}

                  {proofingInfo && (
                    <span
                      title={`Client favorite: ${proofingInfo.clients.join(", ")}`}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold shadow-xs"
                    >
                      <Heart size={10} fill="currentColor" />
                      <span className="tabular-nums">{proofingInfo.count}</span>
                    </span>
                  )}

                  {isStarred && (
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-slate-900/85 text-amber-300 text-[10px] font-bold shadow-xs">
                      <Star size={10} fill="currentColor" />
                    </span>
                  )}
                </div>

                {/* Top-Right: Per-Item Hover/Focus Actions (Star, Move to Album, Set Cover, Delete) */}
                <div
                  className={`absolute top-2 right-2 flex items-center gap-1 z-20 transition-opacity ${
                    isMoveMenuOpen
                      ? "opacity-100"
                      : "opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
                  }`}
                >
                  {/* Star / Favorite Toggle */}
                  <button
                    type="button"
                    title={isStarred ? "Remove studio star" : "Star as favorite"}
                    aria-label={isStarred ? "Remove studio star" : "Star as favorite"}
                    aria-pressed={isStarred}
                    onClick={(e) => onToggleStarMedia(item.Media_ID, e)}
                    className={`w-7 h-7 rounded-lg inline-flex items-center justify-center transition-colors cursor-pointer ${
                      isStarred
                        ? "bg-amber-400 text-slate-950"
                        : "bg-black/60 hover:bg-amber-400 hover:text-slate-950 text-white"
                    }`}
                  >
                    <Star size={13} fill={isStarred ? "currentColor" : "none"} />
                  </button>

                  {/* Move to Album Popover Trigger */}
                  {albums.length > 0 && (
                    <div className="relative">
                      <button
                        type="button"
                        title="Move to album"
                        aria-label="Move to album"
                        aria-expanded={isMoveMenuOpen}
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenMoveMenuMediaId(isMoveMenuOpen ? null : item.Media_ID);
                        }}
                        className={`w-7 h-7 rounded-lg inline-flex items-center justify-center transition-colors cursor-pointer ${
                          isMoveMenuOpen
                            ? "bg-teal-600 text-white"
                            : "bg-black/60 hover:bg-teal-600 text-white"
                        }`}
                      >
                        <FolderInput size={13} />
                      </button>

                      {isMoveMenuOpen && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="absolute right-0 mt-1.5 w-44 rounded-xl bg-white border border-slate-200 shadow-xl py-1.5 z-40"
                        >
                          <div className="px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                            Move to Album
                          </div>
                          {albums.map((album) => {
                            const isCurrentAlbum = item.Album_ID === album.Album_ID;
                            const label = formatGalleryAlbumTitle(album.Name);
                            return (
                              <button
                                key={album.Album_ID}
                                type="button"
                                disabled={isCurrentAlbum}
                                onClick={() => {
                                  onMoveSingleMedia(item.Media_ID, album.Album_ID);
                                  setOpenMoveMenuMediaId(null);
                                }}
                                className={`w-full px-2.5 py-1.5 text-left text-xs flex items-center justify-between gap-2 transition-colors ${
                                  isCurrentAlbum
                                    ? "bg-teal-50 text-teal-800 font-bold cursor-default"
                                    : "text-slate-700 hover:bg-slate-50 font-medium cursor-pointer"
                                }`}
                              >
                                <span className="truncate">{label}</span>
                                {isCurrentAlbum && <Check size={12} className="shrink-0" />}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Set as Gallery Cover (Photos only) */}
                  {!isVideo && !isCover && (
                    <button
                      type="button"
                      title="Set as gallery cover"
                      aria-label="Set as gallery cover"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSetCoverImage(item.Url);
                      }}
                      className="w-7 h-7 rounded-lg bg-black/60 hover:bg-teal-600 text-white inline-flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <Sparkles size={13} />
                    </button>
                  )}

                  {/* Delete Single Item */}
                  <button
                    type="button"
                    title="Delete media"
                    aria-label="Delete media"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteSingleMedia(item.Media_ID);
                    }}
                    className="w-7 h-7 rounded-lg bg-black/60 hover:bg-red-600 text-white inline-flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
