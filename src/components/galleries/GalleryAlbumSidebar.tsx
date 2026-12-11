"use client";

import { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  GripVertical,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { formatGalleryAlbumTitle } from "@/lib/gallery-display-utils";

export interface ManagerAlbum {
  Album_ID: number;
  Name: string;
  Sort_Order?: number | null;
}

export interface ManagerMedia {
  Media_ID: number;
  Album_ID?: number | null;
  Media_Type: "photo" | "video" | string;
  Url: string;
  Thumbnail_Url?: string | null;
  File_Name?: string | null;
  Caption?: string | null;
}

interface GalleryAlbumSidebarProps {
  albums: ManagerAlbum[];
  media: ManagerMedia[];
  selectedAlbumId: number | "all";
  onSelectAlbum: (albumId: number | "all") => void;
  renamingAlbumId: number | null;
  renameAlbumText: string;
  onStartRename: (album: ManagerAlbum) => void;
  onChangeRenameText: (val: string) => void;
  onCommitRename: (albumId: number) => void;
  onCancelRename: () => void;
  onMoveAlbum: (index: number, direction: -1 | 1) => void;
  onReorderByDrop: (fromAlbumId: number, toAlbumId: number) => void;
  onRequestDeleteAlbum: (album: ManagerAlbum) => void;
  onOpenAddAlbum: () => void;
  orderSavedPulse?: boolean;
}

export default function GalleryAlbumSidebar({
  albums,
  media,
  selectedAlbumId,
  onSelectAlbum,
  renamingAlbumId,
  renameAlbumText,
  onStartRename,
  onChangeRenameText,
  onCommitRename,
  onCancelRename,
  onMoveAlbum,
  onReorderByDrop,
  onRequestDeleteAlbum,
  onOpenAddAlbum,
  orderSavedPulse = false,
}: GalleryAlbumSidebarProps) {
  const [draggingAlbumId, setDraggingAlbumId] = useState<number | null>(null);
  const [dragOverAlbumId, setDragOverAlbumId] = useState<number | null>(null);

  const activeAlbumIndex =
    selectedAlbumId === "all"
      ? -1
      : albums.findIndex((a) => a.Album_ID === selectedAlbumId);

  return (
    <>
      {/* Mobile Horizontal Album Strip + Quick Reorder Controls */}
      <div className="lg:hidden w-full space-y-2">
        <div className="flex items-center gap-2">
          <div className="tabs-scroll border-b-0 flex-1 gap-1.5 py-0.5">
            <button
              type="button"
              onClick={() => onSelectAlbum("all")}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border cursor-pointer transition-colors ${
                selectedAlbumId === "all"
                  ? "bg-teal-700 text-white border-teal-700"
                  : "bg-white text-slate-600 border-slate-200"
              }`}
            >
              All Media ({media.length})
            </button>
            {albums.map((album) => {
              const count = media.filter((m) => m.Album_ID === album.Album_ID).length;
              const displayName = formatGalleryAlbumTitle(album.Name);
              return (
                <button
                  key={album.Album_ID}
                  type="button"
                  onClick={() => onSelectAlbum(album.Album_ID)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border cursor-pointer transition-colors ${
                    selectedAlbumId === album.Album_ID
                      ? "bg-teal-700 text-white border-teal-700"
                      : "bg-white text-slate-600 border-slate-200"
                  }`}
                >
                  {displayName} ({count})
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={onOpenAddAlbum}
            className="w-8 h-8 rounded-full bg-white border border-slate-200 inline-flex items-center justify-center text-teal-700 shrink-0 cursor-pointer hover:border-teal-500"
            title="Add Album"
            aria-label="Add Album"
          >
            <Plus size={15} />
          </button>
        </div>

        {/* Mobile Reorder & Manage Strip for Active Album */}
        {activeAlbumIndex !== -1 && albums.length > 1 && (
          <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs text-slate-600">
            <span className="font-semibold truncate">
              Order: #{activeAlbumIndex + 1} of {albums.length}
            </span>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                disabled={activeAlbumIndex === 0}
                onClick={() => onMoveAlbum(activeAlbumIndex, -1)}
                aria-label="Move album earlier"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-35 cursor-pointer"
              >
                <ArrowUp size={12} /> Earlier
              </button>
              <button
                type="button"
                disabled={activeAlbumIndex === albums.length - 1}
                onClick={() => onMoveAlbum(activeAlbumIndex, 1)}
                aria-label="Move album later"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-35 cursor-pointer"
              >
                <ArrowDown size={12} /> Later
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Desktop Left Albums Panel */}
      <aside className="hidden lg:block w-72 shrink-0 crm-card p-3 sticky top-28">
        <div className="flex items-center justify-between px-2 py-1.5 mb-2">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
              Albums
            </span>
            {orderSavedPulse && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                <Check size={10} /> Saved
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onOpenAddAlbum}
            className="inline-flex items-center gap-1 text-xs font-bold text-teal-700 hover:text-teal-800 cursor-pointer"
          >
            <Plus size={14} /> Add Album
          </button>
        </div>

        <button
          type="button"
          onClick={() => onSelectAlbum("all")}
          className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-sm mb-1.5 transition-colors cursor-pointer ${
            selectedAlbumId === "all"
              ? "bg-teal-50 text-teal-900 font-bold border border-teal-200/70"
              : "text-slate-600 hover:bg-slate-50 font-medium border border-transparent"
          }`}
        >
          <span className="truncate">All Media</span>
          <span className="text-xs px-1.5 py-0.5 rounded-md bg-white/80 text-slate-600 font-bold tabular-nums">
            {media.length}
          </span>
        </button>

        <div className="space-y-1 mt-1" role="list" aria-label="Gallery albums">
          {albums.map((album, idx) => {
            const count = media.filter((m) => m.Album_ID === album.Album_ID).length;
            const isActive = selectedAlbumId === album.Album_ID;
            const isRenaming = renamingAlbumId === album.Album_ID;
            const isDragging = draggingAlbumId === album.Album_ID;
            const isDragTarget = dragOverAlbumId === album.Album_ID && draggingAlbumId !== album.Album_ID;
            const displayName = formatGalleryAlbumTitle(album.Name);

            return (
              <div
                key={album.Album_ID}
                role="listitem"
                draggable={!isRenaming}
                onDragStart={() => setDraggingAlbumId(album.Album_ID)}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dragOverAlbumId !== album.Album_ID) {
                    setDragOverAlbumId(album.Album_ID);
                  }
                }}
                onDragLeave={() => {
                  if (dragOverAlbumId === album.Album_ID) {
                    setDragOverAlbumId(null);
                  }
                }}
                onDragEnd={() => {
                  setDraggingAlbumId(null);
                  setDragOverAlbumId(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (draggingAlbumId && draggingAlbumId !== album.Album_ID) {
                    onReorderByDrop(draggingAlbumId, album.Album_ID);
                  }
                  setDraggingAlbumId(null);
                  setDragOverAlbumId(null);
                }}
                onClick={() => {
                  if (!isRenaming) onSelectAlbum(album.Album_ID);
                }}
                className={`group flex items-center justify-between gap-1.5 px-2 py-2 rounded-lg text-sm transition-all cursor-pointer border ${
                  isDragTarget
                    ? "border-teal-500 ring-2 ring-teal-500/25 bg-teal-50/70"
                    : isActive
                      ? "bg-teal-50 text-teal-900 font-bold border-teal-200/70"
                      : "text-slate-600 hover:bg-slate-50 font-medium border-transparent"
                } ${isDragging ? "opacity-45" : ""}`}
              >
                <div className="flex items-center gap-1.5 min-w-0 flex-1">
                  <GripVertical
                    size={14}
                    aria-hidden="true"
                    className={`shrink-0 cursor-grab transition-colors ${
                      isActive
                        ? "text-teal-500"
                        : "text-slate-300 group-hover:text-slate-500"
                    }`}
                  />
                  {isRenaming ? (
                    <input
                      autoFocus
                      value={renameAlbumText}
                      onChange={(e) => onChangeRenameText(e.target.value)}
                      onBlur={() => onCommitRename(album.Album_ID)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") onCommitRename(album.Album_ID);
                        if (e.key === "Escape") onCancelRename();
                      }}
                      onClick={(e) => e.stopPropagation()}
                      className="w-full px-1.5 py-0.5 text-xs bg-white border border-teal-500 rounded outline-none text-slate-900"
                    />
                  ) : (
                    <span className="truncate" title={displayName}>
                      {displayName}
                    </span>
                  )}
                </div>

                {!isRenaming && (
                  <div className="flex items-center gap-0.5 shrink-0">
                    {/* Accessible Up/Down Reorder Controls (clearly visible on active/hover/focus) */}
                    {albums.length > 1 && (
                      <div
                        className={`flex items-center transition-opacity ${
                          isActive
                            ? "opacity-90"
                            : "opacity-35 group-hover:opacity-100 group-focus-within:opacity-100"
                        }`}
                      >
                        <button
                          type="button"
                          title={`Move ${displayName} up`}
                          aria-label={`Move ${displayName} up`}
                          disabled={idx === 0}
                          onClick={(e) => {
                            e.stopPropagation();
                            onMoveAlbum(idx, -1);
                          }}
                          className="p-1 rounded hover:bg-white text-slate-500 hover:text-slate-900 disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer"
                        >
                          <ArrowUp size={12} />
                        </button>
                        <button
                          type="button"
                          title={`Move ${displayName} down`}
                          aria-label={`Move ${displayName} down`}
                          disabled={idx === albums.length - 1}
                          onClick={(e) => {
                            e.stopPropagation();
                            onMoveAlbum(idx, 1);
                          }}
                          className="p-1 rounded hover:bg-white text-slate-500 hover:text-slate-900 disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer"
                        >
                          <ArrowDown size={12} />
                        </button>
                      </div>
                    )}

                    <button
                      type="button"
                      title={`Rename ${displayName}`}
                      aria-label={`Rename ${displayName}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onStartRename(album);
                      }}
                      className="opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 p-1 rounded hover:bg-white text-slate-400 hover:text-slate-700 cursor-pointer transition-opacity"
                    >
                      <Pencil size={12} />
                    </button>

                    <button
                      type="button"
                      title={`Delete ${displayName}`}
                      aria-label={`Delete ${displayName}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onRequestDeleteAlbum(album);
                      }}
                      className="opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 p-1 rounded hover:bg-red-50 text-slate-400 hover:text-red-600 cursor-pointer transition-opacity"
                    >
                      <Trash2 size={12} />
                    </button>

                    <span className="text-[11px] font-bold text-slate-500 tabular-nums pl-1 min-w-[18px] text-right">
                      {count}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {albums.length === 0 && (
          <p className="text-xs text-slate-400 text-center py-4">No albums yet.</p>
        )}

        <p className="text-[11px] text-slate-400 px-2 pt-3 mt-3 border-t border-slate-100 leading-relaxed">
          Tip: Drag albums by their handle or use the up/down arrows to reorder how they appear in the client gallery.
        </p>
      </aside>
    </>
  );
}
