"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Minus,
  Plus,
  Trash2,
} from "lucide-react";
import ImageDropzone from "@/components/ui/ImageDropzone";
import {
  POPUP_BODY_FONTS,
  POPUP_COLOR_SWATCHES,
  POPUP_HEADER_FONTS,
  POPUP_LAYOUTS,
  clampPxSize,
  getButtonLegibility,
  parsePxSize,
  type PopupLayout,
} from "@/lib/popup-utils";

interface PopupStyleControlsProps {
  buttonColor: string;
  onChangeButtonColor: (val: string) => void;
  imageUrl: string;
  onChangeImageUrl: (val: string) => void;
  layout: PopupLayout;
  onChangeLayout: (val: PopupLayout) => void;
  modalRadius: string;
  onChangeModalRadius: (val: string) => void;
  buttonRadius: string;
  onChangeButtonRadius: (val: string) => void;
  fontHeader: string;
  onChangeFontHeader: (val: string) => void;
  fontBody: string;
  onChangeFontBody: (val: string) => void;
  fontHeaderSize: string;
  onChangeFontHeaderSize: (val: string) => void;
  fontBodySize: string;
  onChangeFontBodySize: (val: string) => void;
}

function LayoutThumb({ layout }: { layout: PopupLayout }) {
  if (layout === "image-top") {
    return (
      <div className="w-10 h-8 rounded border border-current/25 overflow-hidden flex flex-col">
        <div className="h-3.5 bg-current/25" />
        <div className="flex-1 bg-white/80" />
      </div>
    );
  }
  if (layout === "image-bottom") {
    return (
      <div className="w-10 h-8 rounded border border-current/25 overflow-hidden flex flex-col-reverse">
        <div className="h-3.5 bg-current/25" />
        <div className="flex-1 bg-white/80" />
      </div>
    );
  }
  if (layout === "image-left") {
    return (
      <div className="w-10 h-8 rounded border border-current/25 overflow-hidden flex">
        <div className="w-4 bg-current/25" />
        <div className="flex-1 bg-white/80" />
      </div>
    );
  }
  return (
    <div className="w-10 h-8 rounded border border-current/25 overflow-hidden flex flex-row-reverse">
      <div className="w-4 bg-current/25" />
      <div className="flex-1 bg-white/80" />
    </div>
  );
}

export default function PopupStyleControls({
  buttonColor,
  onChangeButtonColor,
  imageUrl,
  onChangeImageUrl,
  layout,
  onChangeLayout,
  modalRadius,
  onChangeModalRadius,
  buttonRadius,
  onChangeButtonRadius,
  fontHeader,
  onChangeFontHeader,
  fontBody,
  onChangeFontBody,
  fontHeaderSize,
  onChangeFontHeaderSize,
  fontBodySize,
  onChangeFontBodySize,
}: PopupStyleControlsProps) {
  const legibility = getButtonLegibility(buttonColor);
  const activeLayoutMeta =
    POPUP_LAYOUTS.find((l) => l.value === layout) || POPUP_LAYOUTS[0];

  const headerSizeNum = parsePxSize(fontHeaderSize, 32);
  const bodySizeNum = parsePxSize(fontBodySize, 15);

  const headerFontOptions = POPUP_HEADER_FONTS.includes(fontHeader)
    ? POPUP_HEADER_FONTS
    : [fontHeader, ...POPUP_HEADER_FONTS].filter(Boolean);

  const bodyFontOptions = POPUP_BODY_FONTS.includes(fontBody)
    ? POPUP_BODY_FONTS
    : [fontBody, ...POPUP_BODY_FONTS].filter(Boolean);

  return (
    <div className="space-y-6">
      {/* Button Color + Visual Swatches + Legibility Feedback */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <label
            htmlFor="popup-btn-color-hex"
            className="text-xs font-bold uppercase tracking-wider text-slate-600 m-0"
          >
            Button Color
          </label>
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
              legibility.level === "Low"
                ? "bg-amber-50 text-amber-800 border border-amber-200"
                : "bg-emerald-50 text-emerald-700 border border-emerald-200"
            }`}
          >
            {legibility.level === "Low" ? (
              <AlertTriangle size={11} />
            ) : (
              <CheckCircle2 size={11} />
            )}
            {legibility.label}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label
            className="relative w-10 h-10 rounded-xl border border-slate-300 overflow-hidden cursor-pointer shrink-0 shadow-xs"
            style={{ backgroundColor: legibility.validHex }}
            title="Pick button color"
          >
            <input
              type="color"
              value={legibility.validHex}
              onChange={(e) => onChangeButtonColor(e.target.value)}
              className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
              aria-label="Choose button color"
            />
          </label>

          <input
            id="popup-btn-color-hex"
            type="text"
            value={buttonColor}
            onChange={(e) => onChangeButtonColor(e.target.value)}
            placeholder="#3b82f6"
            className="w-28 px-3 py-2 rounded-lg border border-slate-300 font-mono text-xs text-slate-800 focus:border-teal-600 focus:outline-none"
          />

          <div className="flex items-center gap-1.5 flex-wrap">
            {POPUP_COLOR_SWATCHES.map((swatch) => {
              const isSelected = legibility.validHex === swatch.hex;
              return (
                <button
                  key={swatch.hex}
                  type="button"
                  title={swatch.name}
                  aria-label={`Set button color to ${swatch.name}`}
                  onClick={() => onChangeButtonColor(swatch.hex)}
                  style={{ backgroundColor: swatch.hex }}
                  className={`w-6 h-6 rounded-full cursor-pointer transition-transform hover:scale-110 ${
                    isSelected
                      ? "ring-2 ring-offset-2 ring-slate-900 scale-105"
                      : "ring-1 ring-black/10"
                  }`}
                />
              );
            })}
          </div>
        </div>
      </div>

      {/* Popup Image + Layout-Aware Framing Feedback */}
      <div className="space-y-2">
        <ImageDropzone
          label="Popup Image (Optional)"
          value={imageUrl}
          onChange={onChangeImageUrl}
          aspectRatio="video"
        />
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            <strong className="text-slate-700">{activeLayoutMeta.label}:</strong>{" "}
            {activeLayoutMeta.aspectHint}
          </span>
          {imageUrl && (
            <button
              type="button"
              onClick={() => onChangeImageUrl("")}
              className="inline-flex items-center gap-1 text-red-600 hover:text-red-700 font-semibold cursor-pointer"
            >
              <Trash2 size={12} /> Remove image
            </button>
          )}
        </div>
      </div>

      {/* Layout & Styling */}
      <div className="pt-5 border-t border-slate-200 space-y-4">
        <div>
          <h4 className="text-sm font-extrabold text-slate-900 m-0">
            Layout &amp; Styling
          </h4>
          <p className="text-xs text-slate-500 mt-0.5 mb-0">
            {activeLayoutMeta.framingTip}
          </p>
        </div>

        {/* Visual 4-Way Popup Layout Picker */}
        <div>
          <span className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
            Popup Layout
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {POPUP_LAYOUTS.map((opt) => {
              const active = layout === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onChangeLayout(opt.value)}
                  aria-pressed={active}
                  className={`p-2.5 rounded-xl border-2 flex flex-col items-center gap-2 transition-all cursor-pointer ${
                    active
                      ? "border-teal-700 bg-teal-50/60 text-teal-900"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                  }`}
                >
                  <LayoutThumb layout={opt.value} />
                  <span className="text-[11px] font-bold whitespace-nowrap">
                    {opt.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label
              htmlFor="popup-modal-radius"
              className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5"
            >
              Modal Roundness
            </label>
            <select
              id="popup-modal-radius"
              value={modalRadius}
              onChange={(e) => onChangeModalRadius(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-800 focus:border-teal-600 focus:outline-none"
            >
              <option value="0px">Square (0px)</option>
              <option value="8px">Slight (8px)</option>
              <option value="16px">Rounded (16px)</option>
              <option value="24px">Very Rounded (24px)</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="popup-button-radius"
              className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5"
            >
              Button Roundness
            </label>
            <select
              id="popup-button-radius"
              value={buttonRadius}
              onChange={(e) => onChangeButtonRadius(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-800 focus:border-teal-600 focus:outline-none"
            >
              <option value="0px">Square (0px)</option>
              <option value="4px">Slight (4px)</option>
              <option value="8px">Rounded (8px)</option>
              <option value="999px">Pill (999px)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Typography */}
      <div className="pt-5 border-t border-slate-200 space-y-4">
        <div>
          <h4 className="text-sm font-extrabold text-slate-900 m-0">
            Typography
          </h4>
          <p className="text-xs text-slate-500 mt-0.5 mb-0">
            Choose Google Fonts and fine-tune headline and body scale in real time.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Header Font */}
          <div className="space-y-1.5">
            <label
              htmlFor="popup-header-font"
              className="block text-xs font-bold uppercase tracking-wider text-slate-600"
            >
              Header Font
            </label>
            <select
              id="popup-header-font"
              value={fontHeader}
              onChange={(e) => onChangeFontHeader(e.target.value)}
              style={{ fontFamily: `"${fontHeader}", Georgia, serif` }}
              className="w-full px-3 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
            >
              {headerFontOptions.map((font) => (
                <option key={font} value={font}>
                  {font}
                </option>
              ))}
            </select>
            <div
              style={{ fontFamily: `"${fontHeader}", Georgia, serif` }}
              className="text-base font-bold text-slate-700 px-1 truncate"
            >
              Aa Bb — {fontHeader}
            </div>
          </div>

          {/* Header Size Stepper */}
          <div className="space-y-1.5">
            <label
              htmlFor="popup-header-size"
              className="block text-xs font-bold uppercase tracking-wider text-slate-600"
            >
              Header Size
            </label>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Decrease header size"
                onClick={() =>
                  onChangeFontHeaderSize(
                    `${clampPxSize(headerSizeNum - 2, 18, 48)}px`
                  )
                }
                className="w-9 h-10 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 inline-flex items-center justify-center text-slate-700 cursor-pointer shrink-0"
              >
                <Minus size={14} />
              </button>
              <input
                id="popup-header-size"
                type="text"
                value={fontHeaderSize}
                onChange={(e) => onChangeFontHeaderSize(e.target.value)}
                className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-slate-300 text-center font-mono text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
              />
              <button
                type="button"
                aria-label="Increase header size"
                onClick={() =>
                  onChangeFontHeaderSize(
                    `${clampPxSize(headerSizeNum + 2, 18, 48)}px`
                  )
                }
                className="w-9 h-10 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 inline-flex items-center justify-center text-slate-700 cursor-pointer shrink-0"
              >
                <Plus size={14} />
              </button>
            </div>
            <input
              type="range"
              min={18}
              max={48}
              step={1}
              value={clampPxSize(headerSizeNum, 18, 48)}
              onChange={(e) => onChangeFontHeaderSize(`${e.target.value}px`)}
              aria-label="Header size slider"
              className="w-full accent-teal-700 cursor-pointer"
            />
          </div>

          {/* Body Font */}
          <div className="space-y-1.5">
            <label
              htmlFor="popup-body-font"
              className="block text-xs font-bold uppercase tracking-wider text-slate-600"
            >
              Body Font
            </label>
            <select
              id="popup-body-font"
              value={fontBody}
              onChange={(e) => onChangeFontBody(e.target.value)}
              style={{ fontFamily: `"${fontBody}", sans-serif` }}
              className="w-full px-3 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
            >
              {bodyFontOptions.map((font) => (
                <option key={font} value={font}>
                  {font}
                </option>
              ))}
            </select>
            <div
              style={{ fontFamily: `"${fontBody}", sans-serif` }}
              className="text-xs text-slate-600 px-1 truncate"
            >
              Aa Bb — {fontBody}
            </div>
          </div>

          {/* Body Size Stepper */}
          <div className="space-y-1.5">
            <label
              htmlFor="popup-body-size"
              className="block text-xs font-bold uppercase tracking-wider text-slate-600"
            >
              Body Size
            </label>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Decrease body size"
                onClick={() =>
                  onChangeFontBodySize(
                    `${clampPxSize(bodySizeNum - 1, 12, 22)}px`
                  )
                }
                className="w-9 h-10 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 inline-flex items-center justify-center text-slate-700 cursor-pointer shrink-0"
              >
                <Minus size={14} />
              </button>
              <input
                id="popup-body-size"
                type="text"
                value={fontBodySize}
                onChange={(e) => onChangeFontBodySize(e.target.value)}
                className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-slate-300 text-center font-mono text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
              />
              <button
                type="button"
                aria-label="Increase body size"
                onClick={() =>
                  onChangeFontBodySize(
                    `${clampPxSize(bodySizeNum + 1, 12, 22)}px`
                  )
                }
                className="w-9 h-10 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 inline-flex items-center justify-center text-slate-700 cursor-pointer shrink-0"
              >
                <Plus size={14} />
              </button>
            </div>
            <input
              type="range"
              min={12}
              max={22}
              step={1}
              value={clampPxSize(bodySizeNum, 12, 22)}
              onChange={(e) => onChangeFontBodySize(`${e.target.value}px`)}
              aria-label="Body size slider"
              className="w-full accent-teal-700 cursor-pointer"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
