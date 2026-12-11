export type PopupLayout = "image-top" | "image-left" | "image-right" | "image-bottom";
export type PopupDisplayFrequency = "session" | "days" | "always";

export interface PopupLayoutMeta {
  value: PopupLayout;
  label: string;
  framingTip: string;
  aspectHint: string;
}

export const POPUP_LAYOUTS: PopupLayoutMeta[] = [
  {
    value: "image-top",
    label: "Image Top",
    framingTip: "Displays as a top header banner above your headline and email form.",
    aspectHint: "Wide landscape crop (16:9 recommended)",
  },
  {
    value: "image-left",
    label: "Image Left",
    framingTip: "Displays as a 50/50 editorial split with your photo on the left.",
    aspectHint: "Tall portrait crop (3:4 recommended)",
  },
  {
    value: "image-right",
    label: "Image Right",
    framingTip: "Displays as a 50/50 editorial split with your photo on the right.",
    aspectHint: "Tall portrait crop (3:4 recommended)",
  },
  {
    value: "image-bottom",
    label: "Image Bottom",
    framingTip: "Leads with your headline and form first, anchored by a banner below.",
    aspectHint: "Wide landscape crop (16:9 recommended)",
  },
];

export const POPUP_COLOR_SWATCHES = [
  { hex: "#0f172a", name: "Charcoal" },
  { hex: "#0f766e", name: "Clover Teal" },
  { hex: "#3b82f6", name: "Studio Blue" },
  { hex: "#1c1917", name: "Espresso" },
  { hex: "#b45309", name: "Warm Amber" },
  { hex: "#9f1239", name: "Editorial Rose" },
];

export const POPUP_HEADER_FONTS = [
  "Forum",
  "Playfair Display",
  "Cormorant Garamond",
  "Lora",
  "DM Serif Display",
  "Inter",
  "Montserrat",
  "Plus Jakarta Sans",
];

export const POPUP_BODY_FONTS = [
  "Alata",
  "Inter",
  "DM Sans",
  "Lato",
  "Work Sans",
  "Montserrat",
  "Open Sans",
];

export function normalizeHexColor(raw: string): string | null {
  const cleaned = raw.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(cleaned)) return cleaned.toLowerCase();
  if (/^#[0-9a-fA-F]{3}$/.test(cleaned)) {
    const [, r, g, b] = cleaned;
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return null;
}

function relativeLuminance(hex: string): number {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;

  const toLinear = (c: number) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);

  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export interface ButtonLegibilityResult {
  validHex: string;
  contrastWithWhite: number;
  level: "AAA" | "AA" | "Low";
  label: string;
}

/**
 * Evaluates WCAG contrast ratio of white button text against the chosen background hex color.
 */
export function getButtonLegibility(rawHex: string): ButtonLegibilityResult {
  const validHex = normalizeHexColor(rawHex) || "#3b82f6";
  const lumBg = relativeLuminance(validHex);
  const ratio = (1.0 + 0.05) / (lumBg + 0.05);
  const rounded = Math.round(ratio * 10) / 10;

  if (ratio >= 7) {
    return {
      validHex,
      contrastWithWhite: rounded,
      level: "AAA",
      label: `Excellent contrast (${rounded}:1)`,
    };
  }
  if (ratio >= 4.5) {
    return {
      validHex,
      contrastWithWhite: rounded,
      level: "AA",
      label: `Good contrast (${rounded}:1)`,
    };
  }
  return {
    validHex,
    contrastWithWhite: rounded,
    level: "Low",
    label: `Low contrast with white text (${rounded}:1) — try a darker shade`,
  };
}

export function parsePxSize(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const num = parseInt(String(raw).replace(/[^\d]/g, ""), 10);
  return Number.isFinite(num) && num > 0 ? num : fallback;
}

export function clampPxSize(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

export function buildGoogleFontsUrl(fonts: string[]): string | null {
  const unique = Array.from(
    new Set(
      fonts
        .map((f) => f.trim().replace(/[^a-zA-Z0-9 _-]/g, ""))
        .filter((f) => f.length > 0)
    )
  );
  if (unique.length === 0) return null;
  const families = unique
    .map((f) => `family=${f.replace(/\s+/g, "+")}:wght@400;600;700`)
    .join("&");
  return `https://fonts.googleapis.com/css2?${families}&display=swap`;
}
