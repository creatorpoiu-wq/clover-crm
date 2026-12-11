"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Clock,
  Image as ImageIcon,
  Mail,
  Monitor,
  Smartphone,
  Users,
  X,
  Zap,
} from "lucide-react";
import {
  buildGoogleFontsUrl,
  normalizeHexColor,
  type PopupDisplayFrequency,
  type PopupLayout,
} from "@/lib/popup-utils";

interface PopupLivePreviewProps {
  internalName: string;
  headline: string;
  description: string;
  buttonText: string;
  buttonColor: string;
  imageUrl: string;
  layout: PopupLayout;
  modalRadius: string;
  buttonRadius: string;
  fontHeader: string;
  fontBody: string;
  fontHeaderSize: string;
  fontBodySize: string;
  active: boolean;
  delaySeconds: number;
  displayFrequency: PopupDisplayFrequency;
  dismissDays: number;
}

export default function PopupLivePreview({
  internalName,
  headline,
  description,
  buttonText,
  buttonColor,
  imageUrl,
  layout,
  modalRadius,
  buttonRadius,
  fontHeader,
  fontBody,
  fontHeaderSize,
  fontBodySize,
  active,
  delaySeconds,
  displayFrequency,
  dismissDays,
}: PopupLivePreviewProps) {
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");

  // Load selected Google Fonts dynamically for accurate live preview rendering
  useEffect(() => {
    const href = buildGoogleFontsUrl([fontHeader, fontBody]);
    if (!href) return;
    const linkId = "clover-popup-preview-fonts";
    let linkEl = document.getElementById(linkId) as HTMLLinkElement | null;
    if (!linkEl) {
      linkEl = document.createElement("link");
      linkEl.id = linkId;
      linkEl.rel = "stylesheet";
      document.head.appendChild(linkEl);
    }
    if (linkEl.href !== href) {
      linkEl.href = href;
    }
  }, [fontHeader, fontBody]);

  const isHorizontal =
    device === "desktop" && (layout === "image-left" || layout === "image-right");
  const safeBtnColor = normalizeHexColor(buttonColor) || "#3b82f6";
  const showingExampleHeadline = !headline.trim();
  const showingExampleDesc = !description.trim();

  const frequencySummary =
    displayFrequency === "session"
      ? "Once per session"
      : displayFrequency === "days"
        ? `Every ${dismissDays} ${dismissDays === 1 ? "day" : "days"}`
        : "Every visit until subscribed";

  const flexDirection =
    device === "mobile"
      ? layout === "image-bottom"
        ? "column-reverse"
        : "column"
      : layout === "image-left"
        ? "row"
        : layout === "image-right"
          ? "row-reverse"
          : layout === "image-bottom"
            ? "column-reverse"
            : "column";

  return (
    <div className="space-y-4 lg:sticky lg:top-24">
      <div className="crm-card overflow-hidden">
        {/* Preview Header */}
        <div className="px-4 py-3 border-b border-slate-200/80 bg-white flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-extrabold text-slate-900 m-0">
              Live Preview
            </h3>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                active
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : "bg-slate-100 text-slate-500 border-slate-200"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  active ? "bg-emerald-500" : "bg-slate-400"
                }`}
              />
              {active ? "Active" : "Paused"}
            </span>
          </div>

          {/* Desktop / Mobile Switcher */}
          <div className="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200">
            <button
              type="button"
              onClick={() => setDevice("desktop")}
              aria-pressed={device === "desktop"}
              title="Desktop preview"
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                device === "desktop"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <Monitor size={12} /> Desktop
            </button>
            <button
              type="button"
              onClick={() => setDevice("mobile")}
              aria-pressed={device === "mobile"}
              title="Mobile preview"
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                device === "mobile"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <Smartphone size={12} /> Mobile
            </button>
          </div>
        </div>

        {/* Mock Website Canvas */}
        <div className="relative bg-gradient-to-br from-slate-200/80 via-slate-100 to-stone-200/70 p-4 sm:p-6 min-h-[470px] flex items-center justify-center overflow-hidden">
          {/* Subtle Website Wireframe Chrome */}
          <div className="absolute top-3 left-3 right-3 flex items-center justify-between text-[11px] text-slate-500/80 pointer-events-none">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
              <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
              <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
              <span className="ml-1.5 font-medium">Your Studio Website</span>
            </div>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/75 backdrop-blur-xs text-[10px] font-semibold text-slate-600">
              <Clock size={10} /> {delaySeconds}s • {frequencySummary}
            </span>
          </div>

          {/* Dimmed Overlay Backdrop */}
          <div className="absolute inset-0 bg-slate-950/20 pointer-events-none" />

          {/* Reactive Popup Modal Card */}
          <div
            style={{
              borderRadius: modalRadius,
              flexDirection,
              maxWidth:
                device === "mobile"
                  ? "295px"
                  : isHorizontal
                    ? "100%"
                    : "360px",
            }}
            className="relative z-10 w-full bg-white shadow-2xl overflow-hidden flex transition-all duration-200 mt-6"
          >
            {/* Close Button Preview */}
            <div
              aria-hidden="true"
              className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-white/85 backdrop-blur-xs text-slate-500 flex items-center justify-center shadow-xs z-20"
            >
              <X size={14} />
            </div>

            {/* Image Region */}
            {imageUrl ? (
              <div
                style={{
                  width: isHorizontal ? "46%" : "100%",
                  height: isHorizontal ? "auto" : "150px",
                  minHeight: isHorizontal ? "320px" : "150px",
                  backgroundImage: `url(${imageUrl})`,
                }}
                className="bg-slate-100 bg-cover bg-center shrink-0 transition-all"
              />
            ) : (
              isHorizontal && (
                <div className="w-[44%] min-h-[300px] bg-slate-100 border-r border-slate-200/70 flex flex-col items-center justify-center p-4 text-center text-slate-400 shrink-0">
                  <ImageIcon size={24} className="mb-2 opacity-60" />
                  <span className="text-[11px] font-semibold">
                    Upload an image to preview split layout
                  </span>
                </div>
              )
            )}

            {/* Content Region */}
            <div
              className={`flex-1 flex flex-col justify-center text-center ${
                isHorizontal ? "p-6 sm:p-7" : "p-5 sm:p-6"
              }`}
            >
              {showingExampleHeadline && (
                <span className="inline-block mx-auto mb-2 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-[10px] font-bold uppercase tracking-wider text-amber-700">
                  Example Preview
                </span>
              )}

              <h4
                style={{
                  fontFamily: `"${fontHeader || "Forum"}", Georgia, serif`,
                  fontSize: fontHeaderSize || "32px",
                }}
                className={`font-bold leading-[1.18] mb-2 mt-0 break-words ${
                  showingExampleHeadline ? "text-slate-400" : "text-slate-900"
                }`}
              >
                {headline.trim() || "Get 10% off your first session!"}
              </h4>

              <p
                style={{
                  fontFamily: `"${fontBody || "Alata"}", system-ui, sans-serif`,
                  fontSize: fontBodySize || "15px",
                }}
                className={`leading-relaxed mb-4 mt-0 break-words ${
                  showingExampleDesc ? "text-slate-400 italic" : "text-slate-600"
                }`}
              >
                {description.trim() ||
                  "Join our studio list for seasonal mini-session drops & priority dates."}
              </p>

              <div className="space-y-2.5 text-left">
                <input
                  type="text"
                  placeholder="Your Name"
                  disabled
                  style={{
                    fontFamily: `"${fontBody || "Alata"}", system-ui, sans-serif`,
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50/50 text-xs text-slate-600"
                />
                <input
                  type="email"
                  placeholder="Your Email Address"
                  disabled
                  style={{
                    fontFamily: `"${fontBody || "Alata"}", system-ui, sans-serif`,
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50/50 text-xs text-slate-600"
                />
                <button
                  type="button"
                  disabled
                  style={{
                    fontFamily: `"${fontBody || "Alata"}", system-ui, sans-serif`,
                    backgroundColor: safeBtnColor,
                    borderRadius: buttonRadius,
                  }}
                  className="w-full py-2.5 px-4 text-white font-bold text-xs border-0 shadow-xs transition-all"
                >
                  {buttonText.trim() || "Subscribe"}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Captured Lead Flow Context */}
      <div className="crm-card p-4 space-y-2.5">
        <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
          Where Popup Leads Go
        </div>

        <div className="space-y-2">
          <Link
            href="/dashboard/contacts"
            className="flex items-start justify-between gap-2 p-2.5 rounded-xl bg-slate-50 hover:bg-teal-50/50 border border-slate-200/80 hover:border-teal-300 transition-colors"
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <span className="w-7 h-7 rounded-lg bg-teal-50 text-teal-700 inline-flex items-center justify-center shrink-0">
                <Users size={13} />
              </span>
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900">
                  Saved in Contacts
                </div>
                <div className="text-[11px] text-slate-500 truncate">
                  Tagged as &ldquo;Popup: {internalName.trim() || "Your Popup"}&rdquo;
                </div>
              </div>
            </div>
            <ArrowUpRight size={13} className="text-slate-400 shrink-0 mt-0.5" />
          </Link>

          <Link
            href="/dashboard/marketing?tab=subscribers"
            className="flex items-start justify-between gap-2 p-2.5 rounded-xl bg-slate-50 hover:bg-teal-50/50 border border-slate-200/80 hover:border-teal-300 transition-colors"
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <span className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-700 inline-flex items-center justify-center shrink-0">
                <Mail size={13} />
              </span>
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900">
                  Added to Email Campaigns
                </div>
                <div className="text-[11px] text-slate-500">
                  Target subscribers by tag in your next campaign
                </div>
              </div>
            </div>
            <ArrowUpRight size={13} className="text-slate-400 shrink-0 mt-0.5" />
          </Link>

          <Link
            href="/dashboard/automations"
            className="flex items-start justify-between gap-2 p-2.5 rounded-xl bg-slate-50 hover:bg-teal-50/50 border border-slate-200/80 hover:border-teal-300 transition-colors"
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <span className="w-7 h-7 rounded-lg bg-amber-50 text-amber-700 inline-flex items-center justify-center shrink-0">
                <Zap size={13} />
              </span>
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900">
                  Ready for Automations
                </div>
                <div className="text-[11px] text-slate-500">
                  Follow up with welcome offers or booking links
                </div>
              </div>
            </div>
            <ArrowUpRight size={13} className="text-slate-400 shrink-0 mt-0.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
