"use client";

import React from "react";
import { Search, X } from "lucide-react";

export type GalleryStatusFilter = "all" | "published" | "draft";
export type GalleryTypeFilter = "all" | "photos" | "videos" | "both";

interface GalleriesFilterBarProps {
  searchQuery: string;
  onSearchChange: (val: string) => void;
  statusFilter: GalleryStatusFilter;
  onStatusChange: (val: GalleryStatusFilter) => void;
  typeFilter: GalleryTypeFilter;
  onTypeChange: (val: GalleryTypeFilter) => void;
  totalCount: number;
  filteredCount: number;
  statusCounts: { all: number; published: number; draft: number };
  typeCounts: { all: number; photos: number; videos: number; both: number };
  onClearFilters: () => void;
}

export default function GalleriesFilterBar({
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusChange,
  typeFilter,
  onTypeChange,
  totalCount,
  filteredCount,
  statusCounts,
  typeCounts,
  onClearFilters,
}: GalleriesFilterBarProps) {
  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    statusFilter !== "all" ||
    typeFilter !== "all";

  return (
    <div className="crm-card p-3.5 sm:p-4 mb-6 space-y-3 min-w-0">
      {/* Row 1: Search + Clearly Labeled Filter Groups */}
      <div className="flex flex-col xl:flex-row xl:items-center gap-3 min-w-0">
        {/* Search Input */}
        <div className="relative flex-1 min-w-0">
          <Search
            size={16}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search galleries by title, client, or URL slug..."
            className="w-full pl-9 pr-3.5 py-2 rounded-lg border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-teal-600 focus:outline-none text-sm text-slate-900"
          />
        </div>

        {/* Labeled Filter Controls */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5 shrink-0">
          {/* Status Group */}
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 shrink-0">
              Status
            </span>
            <div
              role="group"
              aria-label="Filter by gallery status"
              className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5"
            >
              {(
                [
                  { id: "all", label: "All", count: statusCounts.all },
                  {
                    id: "published",
                    label: "Published",
                    count: statusCounts.published,
                  },
                  { id: "draft", label: "Draft", count: statusCounts.draft },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={statusFilter === opt.id}
                  onClick={() => onStatusChange(opt.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap border-0 ${
                    statusFilter === opt.id
                      ? "bg-white text-slate-900 shadow-2xs"
                      : "bg-transparent text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <span>{opt.label}</span>
                  <span
                    className={`text-[10px] tabular-nums ${
                      statusFilter === opt.id
                        ? "text-teal-700 font-bold"
                        : "text-slate-400"
                    }`}
                  >
                    {opt.count}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <span
            aria-hidden="true"
            className="hidden sm:inline-block h-5 w-px bg-slate-200"
          />

          {/* Media Type Group */}
          <div className="flex items-center gap-2 min-w-0 overflow-x-auto no-scrollbar">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 shrink-0">
              Media
            </span>
            <div
              role="group"
              aria-label="Filter by media type"
              className="inline-flex items-center gap-1"
            >
              {(
                [
                  { id: "all", label: "All", count: typeCounts.all },
                  { id: "photos", label: "Photos", count: typeCounts.photos },
                  { id: "videos", label: "Videos", count: typeCounts.videos },
                  { id: "both", label: "Both", count: typeCounts.both },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={typeFilter === opt.id}
                  onClick={() => onTypeChange(opt.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                    typeFilter === opt.id
                      ? "bg-slate-900 text-white border-slate-900"
                      : "bg-white text-slate-600 border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <span>{opt.label}</span>
                  {opt.id !== "all" && opt.count > 0 && (
                    <span
                      className={`text-[10px] tabular-nums ${
                        typeFilter === opt.id
                          ? "text-slate-300"
                          : "text-slate-400"
                      }`}
                    >
                      {opt.count}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Row 2: Active Filter & Result Count Summary */}
      {hasActiveFilters && (
        <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2 text-slate-500">
            <span>
              Showing{" "}
              <strong className="text-slate-900 tabular-nums">
                {filteredCount}
              </strong>{" "}
              of{" "}
              <strong className="text-slate-700 tabular-nums">
                {totalCount}
              </strong>{" "}
              {totalCount === 1 ? "collection" : "collections"}
            </span>
            {statusFilter !== "all" && (
              <span className="px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200/80 font-semibold capitalize">
                Status: {statusFilter}
              </span>
            )}
            {typeFilter !== "all" && (
              <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 font-semibold capitalize">
                Media: {typeFilter}
              </span>
            )}
            {searchQuery.trim() && (
              <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 font-medium max-w-[200px] truncate">
                &ldquo;{searchQuery.trim()}&rdquo;
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onClearFilters}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 bg-transparent border-0 cursor-pointer transition-colors"
          >
            <X size={12} aria-hidden="true" />
            <span>Clear filters</span>
          </button>
        </div>
      )}
    </div>
  );
}
