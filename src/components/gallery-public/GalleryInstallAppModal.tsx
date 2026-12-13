"use client";

import { Share, PlusSquare, Smartphone, X, Download } from "lucide-react";

interface GalleryInstallAppModalProps {
  open: boolean;
  galleryTitle: string;
  companyName?: string;
  canNativePrompt: boolean;
  onTriggerNativeInstall: () => Promise<void>;
  onClose: () => void;
}

export default function GalleryInstallAppModal({
  open,
  galleryTitle,
  companyName,
  canNativePrompt,
  onTriggerNativeInstall,
  onClose,
}: GalleryInstallAppModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[120] bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-[#e6e3dc] space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#1c1d22] text-white flex items-center justify-center shrink-0">
              <Smartphone size={20} />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[#1c1d22] m-0">
                Save Gallery App to Home Screen
              </h3>
              <p className="text-xs text-[#7c7f87] m-0 mt-0.5">
                {galleryTitle} {companyName ? `· ${companyName}` : ""}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[#7c7f87] hover:text-[#1c1d22] bg-transparent border-0 cursor-pointer p-1"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <p className="text-xs text-[#555961] leading-relaxed m-0">
          Install this gallery as a dedicated app icon on your phone or desktop for instant full-screen viewing anytime.
        </p>

        {canNativePrompt && (
          <button
            type="button"
            onClick={onTriggerNativeInstall}
            className="w-full py-3 px-4 rounded-xl bg-[#1c1d22] hover:bg-black text-white text-xs font-semibold uppercase tracking-[0.1em] inline-flex items-center justify-center gap-2 border-0 cursor-pointer"
          >
            <Download size={14} /> Install Gallery App Now
          </button>
        )}

        <div className="bg-[#faf9f6] border border-[#e6e3dc] rounded-xl p-4 space-y-3">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#7c7f87]">
            iPhone &amp; iPad (Safari)
          </div>
          <ol className="text-xs text-[#3b3e46] space-y-2 m-0 pl-4 leading-relaxed">
            <li>
              Tap the <strong className="inline-flex items-center gap-1"><Share size={12} /> Share</strong> button in Safari&apos;s toolbar.
            </li>
            <li>
              Scroll down and tap <strong className="inline-flex items-center gap-1"><PlusSquare size={12} /> Add to Home Screen</strong>.
            </li>
            <li>
              Tap <strong>Add</strong> in the top-right corner to place <strong>{galleryTitle}</strong> on your home screen.
            </li>
          </ol>
        </div>
      </div>
    </div>
  );
}
