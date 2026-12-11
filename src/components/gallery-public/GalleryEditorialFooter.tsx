"use client";

import Link from "next/link";
import { ArrowUp, Calendar, ShoppingBag } from "lucide-react";

interface GalleryEditorialFooterProps {
  slug: string;
  collectionTitle: string;
  companyName?: string;
  eventDateLabel?: string | null;
  studioUserId?: string | null;
  hasFloatingBar?: boolean;
}

export default function GalleryEditorialFooter({
  slug,
  collectionTitle,
  companyName,
  eventDateLabel,
  studioUserId,
  hasFloatingBar = false,
}: GalleryEditorialFooterProps) {
  const studioLabel = companyName || "Photography Studio";
  const currentYear = new Date().getFullYear();
  const inquiryHref = studioUserId
    ? `/booking?userId=${encodeURIComponent(studioUserId)}`
    : "/booking";

  return (
    <footer
      className={`border-t border-stone-200/90 bg-white ${
        hasFloatingBar ? "pb-28 sm:pb-24" : "pb-14"
      }`}
    >
      <div className="max-w-5xl mx-auto px-5 sm:px-8 pt-14 text-center">
        {/* Studio Wordmark */}
        <p className="text-xs sm:text-sm font-extrabold uppercase tracking-[0.32em] text-stone-900 mb-2">
          {studioLabel}
        </p>

        {/* Collection & Event Date */}
        <p className="text-xs uppercase tracking-[0.2em] text-stone-400 font-medium mb-7">
          {collectionTitle}
          {eventDateLabel ? `  •  ${eventDateLabel}` : ""}
        </p>

        {/* Subtle Editorial Navigation */}
        <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3 text-xs font-semibold uppercase tracking-[0.16em] text-stone-600 mb-8">
          <Link
            href={`/gallery/${slug}/store`}
            className="inline-flex items-center gap-1.5 hover:text-stone-950 transition-colors"
          >
            <ShoppingBag size={13} aria-hidden="true" />
            Print Store
          </Link>

          <span className="text-stone-300 hidden sm:inline" aria-hidden="true">
            •
          </span>

          <Link
            href={inquiryHref}
            className="inline-flex items-center gap-1.5 hover:text-stone-950 transition-colors"
          >
            <Calendar size={13} aria-hidden="true" />
            Inquire With Studio
          </Link>

          <span className="text-stone-300 hidden sm:inline" aria-hidden="true">
            •
          </span>

          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="inline-flex items-center gap-1.5 hover:text-stone-950 transition-colors cursor-pointer uppercase tracking-[0.16em]"
          >
            <ArrowUp size={13} aria-hidden="true" />
            Back to Top
          </button>
        </div>

        {/* Hairline & Copyright */}
        <div className="w-12 h-px bg-stone-200 mx-auto mb-5" />
        <p className="text-[11px] text-stone-400 tracking-wide">
          &copy; {currentYear} {studioLabel}. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
