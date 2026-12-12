"use client";

import React from "react";
import Link from "next/link";
import {
  Image as ImageIcon,
  Video,
  Layers,
  Copy,
  Check,
  ExternalLink,
  Calendar,
  Lock,
  Trash2,
  ArrowUpRight,
  User,
  UserPlus,
} from "lucide-react";

import {
  coverFocusToObjectPosition,
  type GalleryCoverFocus,
} from "@/lib/gallery-display-utils";

export interface GalleryCollectionRecord {
  Gallery_ID: number;
  Title: string;
  Client_Name: string | null;
  Event_Date: string | null;
  Gallery_Type: "photos" | "videos" | "both";
  Cover_Image: string | null;
  coverFocus?: GalleryCoverFocus | null;
  Slug: string;
  Is_Published: boolean;
  Password?: string | null;
  Photo_Count: number;
  Video_Count: number;
}

interface GalleryCollectionCardProps {
  gallery: GalleryCollectionRecord;
  liveUrl: string;
  isCopied: boolean;
  onCopyLink: (gallery: GalleryCollectionRecord) => void;
  onAssignClient: (gallery: GalleryCollectionRecord) => void;
  onRequestDelete: (gallery: GalleryCollectionRecord) => void;
}

export function formatMediaCount(
  count: number | null | undefined,
  singular: string,
  plural: string
): string {
  const n = Number(count) || 0;
  return `${n.toLocaleString()} ${n === 1 ? singular : plural}`;
}

function formatLocalDate(dateStr: string): string {
  const dateOnly = dateStr.split("T")[0];
  const parts = dateOnly.split("-").map(Number);
  if (parts.length === 3 && parts.every(Number.isFinite)) {
    return new Date(parts[0], parts[1] - 1, parts[2]).toLocaleDateString(
      "en-US",
      {
        month: "short",
        day: "numeric",
        year: "numeric",
      }
    );
  }
  return new Date(dateStr).toLocaleDateString();
}

function MediaTypeIcon({ type }: { type: GalleryCollectionRecord["Gallery_Type"] }) {
  if (type === "photos") return <ImageIcon size={12} aria-hidden="true" />;
  if (type === "videos") return <Video size={12} aria-hidden="true" />;
  return <Layers size={12} aria-hidden="true" />;
}

export default function GalleryCollectionCard({
  gallery,
  liveUrl,
  isCopied,
  onCopyLink,
  onAssignClient,
  onRequestDelete,
}: GalleryCollectionCardProps) {
  const hasClient = Boolean(gallery.Client_Name?.trim());
  const showPhotos =
    gallery.Gallery_Type === "photos" || gallery.Gallery_Type === "both";
  const showVideos =
    gallery.Gallery_Type === "videos" || gallery.Gallery_Type === "both";

  return (
    <article className="crm-card overflow-hidden flex flex-col group hover:border-slate-300 hover:shadow-md transition-all min-w-0">
      {/* Cover Thumbnail */}
      <Link
        href={`/dashboard/galleries/${gallery.Gallery_ID}`}
        className="block relative aspect-[16/10] bg-slate-100 overflow-hidden"
      >
        {gallery.Cover_Image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={gallery.Cover_Image}
            alt={gallery.Title}
            loading="lazy"
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            style={{ objectPosition: coverFocusToObjectPosition(gallery.coverFocus) }}
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-slate-300">
            <ImageIcon size={36} aria-hidden="true" />
            <span className="text-xs font-medium mt-1.5 text-slate-400">
              No cover photo
            </span>
          </div>
        )}

        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/55 to-transparent pointer-events-none" />

        {/* Top-Right Status & Password Badges */}
        <div className="absolute top-3 right-3 flex items-center gap-1.5">
          {gallery.Password && (
            <span
              title="Password protected"
              className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-slate-900/80 text-white backdrop-blur-xs"
            >
              <Lock size={11} aria-hidden="true" />
              <span className="sr-only">Password protected</span>
            </span>
          )}
          <span
            className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wide shadow-2xs ${
              gallery.Is_Published
                ? "bg-emerald-100 text-emerald-800"
                : "bg-white/95 text-slate-700"
            }`}
          >
            {gallery.Is_Published ? "Published" : "Draft"}
          </span>
        </div>

        {/* Bottom-Left Media Type Pill */}
        <div className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 bg-black/60 backdrop-blur-xs text-white px-2.5 py-1 rounded-full text-[11px] font-semibold capitalize">
          <MediaTypeIcon type={gallery.Gallery_Type} />
          <span>{gallery.Gallery_Type}</span>
        </div>
      </Link>

      {/* Card Body */}
      <div className="p-4 flex-1 flex flex-col min-w-0">
        <Link
          href={`/dashboard/galleries/${gallery.Gallery_ID}`}
          className="text-base font-bold text-slate-900 hover:text-teal-700 transition-colors truncate no-underline"
        >
          {gallery.Title}
        </Link>

        {/* Client Assignment & Event Date Row */}
        <div className="mt-1.5 flex items-center flex-wrap gap-x-2 gap-y-1.5 text-xs min-w-0">
          {hasClient ? (
            <button
              type="button"
              onClick={() => onAssignClient(gallery)}
              title="Change assigned client"
              className="inline-flex items-center gap-1 text-slate-600 hover:text-teal-700 font-medium bg-transparent border-0 p-0 cursor-pointer truncate max-w-full transition-colors"
            >
              <User size={12} className="text-slate-400 shrink-0" />
              <span className="truncate">{gallery.Client_Name}</span>
            </button>
          ) : (
            <div className="inline-flex items-center gap-2 flex-wrap">
              <span className="text-slate-400 italic">No client assigned</span>
              <button
                type="button"
                onClick={() => onAssignClient(gallery)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200/80 text-[11px] font-semibold cursor-pointer transition-colors"
              >
                <UserPlus size={11} aria-hidden="true" />
                <span>Assign Client</span>
              </button>
            </div>
          )}

          {gallery.Event_Date && (
            <>
              <span className="text-slate-300" aria-hidden="true">
                •
              </span>
              <span className="inline-flex items-center gap-1 text-slate-500 shrink-0">
                <Calendar size={11} aria-hidden="true" />
                <span>{formatLocalDate(gallery.Event_Date)}</span>
              </span>
            </>
          )}
        </div>

        {/* Footer: Properly Pluralized Media Count + Separated Actions */}
        <div className="mt-auto pt-3.5 mt-4 border-t border-slate-100 flex items-center justify-between gap-2 min-w-0">
          <div className="text-xs font-medium text-slate-500 tabular-nums truncate">
            {showPhotos && (
              <span>
                {formatMediaCount(gallery.Photo_Count, "photo", "photos")}
              </span>
            )}
            {gallery.Gallery_Type === "both" && (
              <span className="mx-1.5 text-slate-300">•</span>
            )}
            {showVideos && (
              <span>
                {formatMediaCount(gallery.Video_Count, "film", "films")}
              </span>
            )}
          </div>

          {/* Actions: Share/Nav | Destructive | Primary Manage */}
          <div className="flex items-center gap-1 shrink-0">
            {/* Share / Live View Group */}
            <button
              type="button"
              onClick={() => onCopyLink(gallery)}
              title={isCopied ? "Link copied!" : "Copy client gallery link"}
              aria-label={`Copy share link for ${gallery.Title}`}
              className={`h-8 rounded-lg inline-flex items-center justify-center gap-1 border-0 transition-colors cursor-pointer ${
                isCopied
                  ? "px-2 bg-emerald-50 text-emerald-700 text-[11px] font-semibold"
                  : "w-8 bg-transparent text-slate-500 hover:text-slate-900 hover:bg-slate-100"
              }`}
            >
              {isCopied ? (
                <>
                  <Check size={13} aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <Copy size={14} aria-hidden="true" />
              )}
            </button>

            {gallery.Is_Published && (
              <a
                href={liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                title="Open live client gallery"
                aria-label={`Open live client gallery for ${gallery.Title}`}
                className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-slate-500 hover:text-teal-700 hover:bg-teal-50 transition-colors"
              >
                <ExternalLink size={14} aria-hidden="true" />
              </a>
            )}

            {/* Visual Separation before Destructive Action */}
            <span
              aria-hidden="true"
              className="h-4 w-px bg-slate-200 mx-0.5"
            />

            <button
              type="button"
              onClick={() => onRequestDelete(gallery)}
              title={`Delete ${gallery.Title}`}
              aria-label={`Delete gallery ${gallery.Title}`}
              className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50 bg-transparent border-0 transition-colors cursor-pointer"
            >
              <Trash2 size={14} aria-hidden="true" />
            </button>

            <Link
              href={`/dashboard/galleries/${gallery.Gallery_ID}`}
              className="ml-1 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-teal-700 text-white text-xs font-semibold no-underline transition-colors"
            >
              <span>Manage</span>
              <ArrowUpRight size={13} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
