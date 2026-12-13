"use client";

import { useState } from "react";
import Link from "next/link";
import {
  BarChart2,
  Check,
  ChevronLeft,
  Copy,
  ExternalLink,
  EyeOff,
  Heart,
  Image as ImageIcon,
  Lock,
  Settings,
  ShoppingBag,
  Users,
} from "lucide-react";
import { formatMediaCount } from "@/lib/gallery-display-utils";

interface GalleryWorkspaceHeaderProps {
  gallery: {
    Gallery_ID: number;
    Title: string;
    Slug: string;
    Client_Name?: string | null;
    Contact_ID?: number | null;
    Password?: string | null;
    Is_Published?: boolean;
    Enable_Proofing?: boolean;
  };
  mediaCount: number;
  albumCount: number;
  activeTab: "media" | "settings" | "proofing" | "analytics";
  onChangeTab: (tab: "media" | "settings" | "proofing" | "analytics") => void;
  totalProofingSelections: number;
  proofingClientCount: number;
  liveUrl: string;
  onTogglePublish: () => void;
  onCopyLink: () => void;
}

export default function GalleryWorkspaceHeader({
  gallery,
  mediaCount,
  albumCount,
  activeTab,
  onChangeTab,
  totalProofingSelections,
  proofingClientCount,
  liveUrl,
  onTogglePublish,
  onCopyLink,
}: GalleryWorkspaceHeaderProps) {
  const [linkCopied, setLinkCopied] = useState(false);

  const handleCopy = () => {
    onCopyLink();
    setLinkCopied(true);
    setTimeout(() => setLinkCopied(false), 2000);
  };

  const contactsHref = gallery.Contact_ID
    ? `/dashboard/contacts/${gallery.Contact_ID}`
    : "/dashboard/contacts";

  return (
    <div className="bg-white border-b border-slate-200/80 sticky top-0 z-20 px-4 sm:px-6 py-3">
      <div className="max-w-[1440px] mx-auto space-y-2.5">
        {/* Top Row: Title + Primary Tabs + Share/Publish Actions */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          {/* Left: Back Button, Collection Title & Clean Pluralized Summary */}
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/dashboard/galleries"
              className="w-8 h-8 rounded-lg border border-slate-200 inline-flex items-center justify-center text-slate-600 hover:bg-slate-100 hover:text-slate-900 shrink-0 transition-colors"
              title="Back to Galleries"
              aria-label="Back to Galleries"
            >
              <ChevronLeft size={17} />
            </Link>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-base sm:text-lg font-extrabold text-slate-900 truncate m-0">
                  {gallery.Title}
                </h1>
                {gallery.Password && (
                  <span
                    title="Password protected"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-semibold shrink-0"
                  >
                    <Lock size={11} /> Locked
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 truncate mt-0.5 m-0">
                {formatMediaCount(mediaCount, "item", "items")} across{" "}
                {formatMediaCount(albumCount, "album", "albums")}
                {gallery.Client_Name ? ` • ${gallery.Client_Name}` : ""}
              </p>
            </div>
          </div>

          {/* Right: View Tabs + Status + Share & Live Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Primary Workspace Tabs */}
            <div
              role="tablist"
              aria-label="Gallery workspace sections"
              className="inline-flex rounded-xl bg-slate-100 p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "media"}
                onClick={() => onChangeTab("media")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  activeTab === "media"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <ImageIcon size={14} /> Media
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "settings"}
                onClick={() => onChangeTab("settings")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  activeTab === "settings"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Settings size={14} /> Settings
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "proofing"}
                onClick={() => onChangeTab("proofing")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  activeTab === "proofing"
                    ? "bg-white text-rose-700 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Heart
                  size={14}
                  className={totalProofingSelections > 0 ? "text-rose-500" : ""}
                  fill={totalProofingSelections > 0 ? "currentColor" : "none"}
                />
                <span>Proofing</span>
                {totalProofingSelections > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-extrabold tabular-nums leading-none">
                    {totalProofingSelections}
                  </span>
                )}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "analytics"}
                onClick={() => onChangeTab("analytics")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  activeTab === "analytics"
                    ? "bg-white text-indigo-700 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <BarChart2 size={14} /> Analytics
              </button>
            </div>

            <div className="h-5 w-px bg-slate-200 hidden sm:block" />

            {/* Publish Toggle */}
            <button
              type="button"
              onClick={onTogglePublish}
              title={gallery.Is_Published ? "Click to unpublish (Draft)" : "Click to publish live"}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                gallery.Is_Published
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100"
                  : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
              }`}
            >
              {gallery.Is_Published ? (
                <>
                  <Check size={14} /> Published
                </>
              ) : (
                <>
                  <EyeOff size={14} /> Draft
                </>
              )}
            </button>

            {/* Copy Link with Instant Visual Feedback */}
            <button
              type="button"
              onClick={handleCopy}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                linkCopied
                  ? "bg-emerald-50 border-emerald-300 text-emerald-700"
                  : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
              }`}
            >
              {linkCopied ? <Check size={13} /> : <Copy size={13} />}
              {linkCopied ? "Copied!" : "Copy Link"}
            </button>

            {/* View Live CTA */}
            <Link
              href={liveUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-teal-700 text-white text-xs font-semibold transition-colors"
            >
              View Live <ExternalLink size={13} />
            </Link>
          </div>
        </div>

        {/* Subtle Studio Context & Workflow Shortcuts Bar */}
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 pt-2 border-t border-slate-100 text-[11px]">
          <div className="flex flex-wrap items-center gap-2 text-slate-500">
            <button
              type="button"
              onClick={() => onChangeTab("proofing")}
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full font-semibold transition-colors cursor-pointer ${
                totalProofingSelections > 0
                  ? "bg-rose-50 text-rose-700 hover:bg-rose-100"
                  : gallery.Enable_Proofing
                    ? "bg-emerald-50/80 text-emerald-700 hover:bg-emerald-100"
                    : "bg-slate-100 text-slate-500 hover:bg-slate-200"
              }`}
            >
              <Heart
                size={11}
                fill={totalProofingSelections > 0 ? "currentColor" : "none"}
              />
              {totalProofingSelections > 0 ? (
                <span>
                  {formatMediaCount(totalProofingSelections, "client selection", "client selections")}{" "}
                  from {formatMediaCount(proofingClientCount, "client", "clients")}
                </span>
              ) : gallery.Enable_Proofing ? (
                <span>Proofing enabled • Awaiting selections</span>
              ) : (
                <span>Proofing paused</span>
              )}
            </button>

            <span className="hidden sm:inline text-slate-300">•</span>
            <span className="hidden sm:inline text-slate-400 font-mono truncate max-w-[260px]">
              /gallery/{gallery.Slug}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-slate-500 font-semibold">
            <Link
              href={contactsHref}
              className="inline-flex items-center gap-1 hover:text-teal-700 transition-colors"
            >
              <Users size={12} />
              <span>
                {gallery.Client_Name ? `Client: ${gallery.Client_Name}` : "Contacts"}
              </span>
            </Link>
            <span className="text-slate-200">|</span>
            <Link
              href="/dashboard/store"
              className="inline-flex items-center gap-1 hover:text-teal-700 transition-colors"
            >
              <ShoppingBag size={12} />
              <span>Print Store</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
