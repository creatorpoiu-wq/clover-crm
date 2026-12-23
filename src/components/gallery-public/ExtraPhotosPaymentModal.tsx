"use client";

import React, { useState } from "react";
import Link from "next/link";
import { X, Lock, Sparkles, CheckCircle2, Image as ImageIcon } from "lucide-react";
import CurrencySwitcher, { useCurrencyConverter } from "@/components/CurrencySwitcher";
import type { PublicGalleryMedia } from "@/lib/gallery-display-utils";

export interface ExtraPhotosModalData {
  maxFreeDownloads: number;
  usedCount: number;
  remaining: number;
  extraPhotoPrice: number;
  fullGalleryDigitalPrice: number;
  extraCountNeeded: number;
  extraMediaIdsNeeded: number[];
  extraTotalUsd: number;
}

interface ExtraPhotosPaymentModalProps {
  open: boolean;
  slug: string;
  clientEmail?: string | null;
  stripeEnabled?: boolean;
  data: ExtraPhotosModalData | null;
  allMedia: PublicGalleryMedia[];
  onClose: () => void;
  onError?: (msg: string) => void;
}

export default function ExtraPhotosPaymentModal({
  open,
  slug,
  clientEmail,
  stripeEnabled = false,
  data,
  allMedia,
  onClose,
  onError,
}: ExtraPhotosPaymentModalProps) {
  const [payingKind, setPayingKind] = useState<"extra" | "all" | null>(null);
  const {
    currency,
    setCurrency,
    fx,
    enabled: fxEnabled,
    supportedCurrencies,
    format: formatPrice,
    isConverted,
  } = useCurrencyConverter({ gallerySlug: slug });

  if (!open || !data) return null;

  const extraIds = data.extraMediaIdsNeeded || [];
  const extraCount = Math.max(1, data.extraCountNeeded || extraIds.length || 1);
  const extraTotalUsd =
    data.extraTotalUsd > 0
      ? data.extraTotalUsd
      : Math.round(extraCount * data.extraPhotoPrice * 100) / 100;

  const previewPhotos = extraIds
    .slice(0, 6)
    .map((id) => allMedia.find((m) => Number(m.Media_ID) === Number(id)))
    .filter(Boolean) as PublicGalleryMedia[];

  const startCheckout = async (mode: "extra" | "all") => {
    setPayingKind(mode);
    try {
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "digital_unlock",
          slug,
          email: clientEmail || "",
          currency,
          ...(mode === "all"
            ? { mediaId: "all" }
            : extraIds.length === 1
              ? { mediaId: extraIds[0] }
              : { mediaIds: extraIds }),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success || !json.url) {
        onError?.(json.error || "Unable to open checkout right now.");
        return;
      }
      window.location.href = json.url;
    } catch {
      onError?.("Could not start checkout. Please try again.");
    } finally {
      setPayingKind(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[115] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Purchase Extra Photos"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-full mb-2">
              <Sparkles size={12} /> Additional Photos
            </div>
            <h3 className="text-lg font-extrabold text-slate-900 m-0">
              Download Limit Reached
            </h3>
            <p className="text-xs text-slate-500 mt-1 m-0">
              Your package includes <strong>{data.maxFreeDownloads}</strong> photo
              {data.maxFreeDownloads === 1 ? "" : "s"} ({data.usedCount} used,{" "}
              {data.remaining} remaining).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer border-0 bg-transparent shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Currency Switcher */}
          {fxEnabled && (
            <div className="flex justify-end">
              <CurrencySwitcher
                currency={currency}
                onChange={setCurrency}
                supportedCurrencies={supportedCurrencies}
                fx={fx}
                enabled={fxEnabled}
                compact
              />
            </div>
          )}

          {/* Selected Extra Photos Thumbnails */}
          {previewPhotos.length > 0 && (
            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <ImageIcon size={12} /> Extra Photo{extraCount === 1 ? "" : "s"} Selected ({extraCount})
              </div>
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {previewPhotos.map((photo) => (
                  <img
                    key={photo.Media_ID}
                    src={photo.Thumbnail_Url || photo.Url}
                    alt={photo.File_Name || "Selected photo"}
                    className="w-14 h-14 rounded-lg object-cover border border-slate-200 shrink-0"
                  />
                ))}
                {extraIds.length > 6 && (
                  <div className="w-14 h-14 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-xs font-bold text-slate-600 shrink-0">
                    +{extraIds.length - 6}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Price Breakdown */}
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2.5 text-sm">
            <div className="flex items-center justify-between text-slate-600">
              <span>
                {extraCount} extra photo{extraCount === 1 ? "" : "s"} ×{" "}
                {formatPrice(data.extraPhotoPrice, { decimals: 2 })}
              </span>
              <span className="font-bold text-slate-900 tabular-nums">
                {formatPrice(extraTotalUsd, { decimals: 2 })}
              </span>
            </div>
            {isConverted && (
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Base price in USD</span>
                <span className="tabular-nums">${extraTotalUsd.toFixed(2)} USD</span>
              </div>
            )}
            <div className="pt-2 border-t border-slate-200 flex items-start gap-2 text-xs text-slate-500">
              <CheckCircle2 size={14} className="text-emerald-600 shrink-0 mt-0.5" />
              <span>
                Already downloaded photos can always be re-downloaded free without using extra credits.
              </span>
            </div>
          </div>

          {/* Actions */}
          <div className="space-y-2.5">
            {stripeEnabled ? (
              <>
                {extraIds.length > 0 && (
                  <button
                    type="button"
                    disabled={payingKind !== null}
                    onClick={() => startCheckout("extra")}
                    className="w-full py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer border-0 disabled:opacity-60 transition-colors"
                  >
                    <Lock size={15} />
                    {payingKind === "extra"
                      ? "Opening Secure Checkout..."
                      : `Purchase ${extraCount} Extra Photo${extraCount === 1 ? "" : "s"} — ${formatPrice(extraTotalUsd, { decimals: 2 })}`}
                  </button>
                )}

                <button
                  type="button"
                  disabled={payingKind !== null}
                  onClick={() => startCheckout("all")}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#35885B] hover:bg-[#2A704A] text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer border-0 disabled:opacity-60 transition-colors"
                >
                  {payingKind === "all"
                    ? "Opening Secure Checkout..."
                    : `Or Unlock Full Gallery Unlimited — ${formatPrice(data.fullGalleryDigitalPrice, { decimals: 2 })}`}
                </button>
              </>
            ) : (
              <Link
                href={`/gallery/${slug}/store`}
                className="w-full py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold flex items-center justify-center gap-2 no-underline"
              >
                Purchase Extra Photos in Print Store
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
