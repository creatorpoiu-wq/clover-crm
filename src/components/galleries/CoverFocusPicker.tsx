"use client";

import React, { useRef, useState } from "react";
import { Crosshair, Monitor, RotateCcw, Smartphone, Check } from "lucide-react";
import {
  coverFocusToObjectPosition,
  normalizeCoverFocus,
  type GalleryCoverFocus,
} from "@/lib/gallery-display-utils";

interface CoverFocusPickerProps {
  imageUrl: string;
  title?: string;
  focus: GalleryCoverFocus;
  onChange: (next: GalleryCoverFocus) => void;
  onQuickSave?: (next: GalleryCoverFocus) => void;
  isSaving?: boolean;
}

export default function CoverFocusPicker({
  imageUrl,
  title,
  focus,
  onChange,
  onQuickSave,
  isSaving = false,
}: CoverFocusPickerProps) {
  const safeFocus = normalizeCoverFocus(focus);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [justSaved, setJustSaved] = useState(false);

  const updateFromClientPoint = (clientX: number, clientY: number) => {
    const el = frameRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const x = Math.min(100, Math.max(0, Math.round(((clientX - rect.left) / rect.width) * 100)));
    const y = Math.min(100, Math.max(0, Math.round(((clientY - rect.top) / rect.height) * 100)));
    onChange({ x, y });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    updateFromClientPoint(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    updateFromClientPoint(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    setIsDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if already released
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 10 : 2;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      onChange({ x: Math.max(0, safeFocus.x - step), y: safeFocus.y });
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      onChange({ x: Math.min(100, safeFocus.x + step), y: safeFocus.y });
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      onChange({ x: safeFocus.x, y: Math.max(0, safeFocus.y - step) });
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      onChange({ x: safeFocus.x, y: Math.min(100, safeFocus.y + step) });
    }
  };

  const objectPosition = coverFocusToObjectPosition(safeFocus);
  const displayTitle = title?.trim() || "Gallery Title";

  return (
    <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-teal-50 text-teal-700 border border-teal-100">
            <Crosshair size={13} />
          </span>
          <div>
            <p className="text-xs font-bold text-slate-800 m-0">
              Cover Focal Point
            </p>
            <p className="text-[11px] text-slate-500 m-0">
              Click or drag on the photo to lock the subject across desktop &amp; mobile screens.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold tabular-nums px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600">
            X {safeFocus.x}% · Y {safeFocus.y}%
          </span>
          <button
            type="button"
            onClick={() => onChange({ x: 50, y: 25 })}
            className="text-[11px] font-semibold px-2 py-1 rounded-md bg-white border border-slate-200 hover:border-slate-300 text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            Upper
          </button>
          <button
            type="button"
            onClick={() => onChange({ x: 50, y: 50 })}
            className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-1 rounded-md bg-white border border-slate-200 hover:border-slate-300 text-slate-600 hover:text-slate-900 cursor-pointer"
            title="Reset to center (50%, 50%)"
          >
            <RotateCcw size={11} />
            Center
          </button>
          {onQuickSave && (
            <button
              type="button"
              disabled={isSaving}
              onClick={() => {
                onQuickSave(safeFocus);
                setJustSaved(true);
                setTimeout(() => setJustSaved(false), 2000);
              }}
              className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-md bg-teal-700 hover:bg-teal-800 text-white border-0 cursor-pointer disabled:opacity-60"
            >
              {justSaved ? <Check size={11} /> : null}
              {justSaved ? "Applied" : "Apply Focus"}
            </button>
          )}
        </div>
      </div>

      {/* Picker + Live Desktop/Mobile Crop Previews */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Interactive Uncropped Focal Picker */}
        <div className="lg:col-span-7 flex flex-col items-center justify-center rounded-xl bg-stone-900/95 p-2.5 border border-slate-200 overflow-hidden">
          <div
            ref={frameRef}
            role="slider"
            tabIndex={0}
            aria-label="Cover image focal point. Click or drag to position, or use arrow keys."
            aria-valuetext={`Horizontal ${safeFocus.x} percent, vertical ${safeFocus.y} percent`}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onKeyDown={handleKeyDown}
            className="relative inline-block max-w-full cursor-crosshair select-none touch-none rounded-lg overflow-hidden focus:outline-none focus:ring-2 focus:ring-teal-500"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imageUrl}
              alt="Set cover focal point"
              draggable={false}
              className="block max-h-[260px] w-auto max-w-full object-contain pointer-events-none select-none"
            />

            {/* Subtle rule-of-thirds grid while dragging */}
            <div
              className={`absolute inset-0 pointer-events-none transition-opacity duration-150 ${
                isDragging ? "opacity-100" : "opacity-0"
              }`}
            >
              <div className="absolute inset-y-0 left-1/3 w-px bg-white/35" />
              <div className="absolute inset-y-0 left-2/3 w-px bg-white/35" />
              <div className="absolute inset-x-0 top-1/3 h-px bg-white/35" />
              <div className="absolute inset-x-0 top-2/3 h-px bg-white/35" />
            </div>

            {/* Focal Point Pin */}
            <div
              className="absolute pointer-events-none -translate-x-1/2 -translate-y-1/2 transition-transform duration-75"
              style={{
                left: `${safeFocus.x}%`,
                top: `${safeFocus.y}%`,
              }}
            >
              <div
                className={`w-8 h-8 rounded-full border-2 border-white shadow-[0_0_0_2px_rgba(15,23,42,0.55),0_4px_12px_rgba(0,0,0,0.45)] flex items-center justify-center ${
                  isDragging ? "scale-110 bg-teal-500/35" : "bg-black/25"
                }`}
              >
                <div className="w-2 h-2 rounded-full bg-white shadow-xs" />
              </div>
            </div>
          </div>
        </div>

        {/* Live Responsive Crop Previews */}
        <div className="lg:col-span-5 space-y-2.5">
          <div className="grid grid-cols-12 gap-2.5 items-end">
            {/* Desktop Widescreen Preview */}
            <div className="col-span-8 space-y-1">
              <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <Monitor size={11} />
                Desktop (16:9)
              </div>
              <div className="relative aspect-video rounded-lg overflow-hidden bg-stone-950 border border-slate-200 shadow-xs">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imageUrl}
                  alt="Desktop cover preview"
                  className="w-full h-full object-cover opacity-85"
                  style={{ objectPosition }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-black/20 flex items-center justify-center p-2">
                  <span className="text-[9px] font-extrabold uppercase tracking-[0.18em] text-white/95 text-center truncate max-w-full drop-shadow">
                    {displayTitle}
                  </span>
                </div>
              </div>
            </div>

            {/* Mobile Portrait Preview */}
            <div className="col-span-4 space-y-1">
              <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <Smartphone size={11} />
                Mobile
              </div>
              <div className="relative aspect-[9/16] rounded-lg overflow-hidden bg-stone-950 border border-slate-200 shadow-xs">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imageUrl}
                  alt="Mobile cover preview"
                  className="w-full h-full object-cover opacity-85"
                  style={{ objectPosition }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-black/20 flex items-center justify-center p-1.5">
                  <span className="text-[7px] font-extrabold uppercase tracking-[0.14em] text-white/95 text-center line-clamp-2 drop-shadow">
                    {displayTitle}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <p className="text-[11px] text-slate-400 leading-relaxed m-0">
            Both screens stay centered around your focal pin so faces and key subjects never get cropped awkwardly.
          </p>
        </div>
      </div>
    </div>
  );
}
