export interface PublicGalleryMedia {
  Media_ID: number;
  Album_ID?: number | null;
  Media_Type: "photo" | "video" | string;
  Url: string;
  Thumbnail_Url?: string | null;
  File_Name?: string | null;
  Caption?: string | null;
  Duration?: string | number | null;
}

export interface PublicGalleryAlbum {
  Album_ID: number;
  Name: string;
  Sort_Order?: number | null;
}

export interface GalleryCoverFocus {
  x: number;
  y: number;
}

export interface GalleryProtectionSettings {
  watermarkEnabled?: boolean;
  watermarkText?: string;
  expiresAt?: string;
  hasDownloadPin?: boolean;
  downloadPin?: string;
  maxFreeDownloads?: number;
  allowWebSize?: boolean;
  allowHighRes?: boolean;
  extraPhotoPrice?: number;
  fullGalleryDigitalPrice?: number;
  requireGuestEmail?: boolean;
  guestGateHeadline?: string;
  autoAddGuestsToNewsletter?: boolean;
  maxProofingSelections?: number;
}

export interface GallerySaleBanner {
  enabled: boolean;
  headline?: string;
  discountPct?: number;
  couponCode?: string;
  expiresAt?: string;
}

export interface PublicGalleryData {
  Gallery_ID: number;
  User_ID?: string | null;
  Title: string;
  Slug?: string;
  Client_Name?: string | null;
  Event_Date?: string | null;
  Cover_Image?: string | null;
  coverFocus?: GalleryCoverFocus | null;
  Gallery_Type?: string | null;
  Is_Published?: boolean;
  Enable_Proofing?: boolean;
  Allow_Download?: boolean;
  Download_Url?: string | null;
  protection?: GalleryProtectionSettings;
  saleBanner?: GallerySaleBanner | null;
  stripeEnabled?: boolean;
}

export function normalizeCoverFocus(raw?: Partial<GalleryCoverFocus> | null): GalleryCoverFocus {
  const rawX = Number(raw?.x);
  const rawY = Number(raw?.y);
  const x = Number.isFinite(rawX) ? Math.min(100, Math.max(0, Math.round(rawX))) : 50;
  const y = Number.isFinite(rawY) ? Math.min(100, Math.max(0, Math.round(rawY))) : 50;
  return { x, y };
}

export function coverFocusToObjectPosition(raw?: Partial<GalleryCoverFocus> | null): string {
  const { x, y } = normalizeCoverFocus(raw);
  return `${x}% ${y}%`;
}

export type GalleryLayoutMode = "masonry" | "grid" | "editorial";
export type GalleryViewMode = "photos" | "films";

/**
 * Normalizes common typos and whitespace in client-facing album/category names
 * (for example, "PORTAITS" / "Portaits" -> "Portraits") without altering valid custom names.
 */
export function formatGalleryAlbumName(rawName?: string | null): string {
  if (!rawName) return "Collection";
  const trimmed = rawName.trim().replace(/\s+/g, " ");
  if (!trimmed) return "Collection";

  return trimmed
    .replace(/\bportaits\b/gi, (match) => {
      if (match === match.toUpperCase()) return "PORTRAITS";
      if (match[0] === match[0].toUpperCase()) return "Portraits";
      return "portraits";
    })
    .replace(/\bportait\b/gi, (match) => {
      if (match === match.toUpperCase()) return "PORTRAIT";
      if (match[0] === match[0].toUpperCase()) return "Portrait";
      return "portrait";
    })
    .replace(/\bceromony\b/gi, (match) => {
      if (match === match.toUpperCase()) return "CEREMONY";
      if (match[0] === match[0].toUpperCase()) return "Ceremony";
      return "ceremony";
    })
    .replace(/\brecp?etion\b/gi, (match) => {
      if (match === match.toUpperCase()) return "RECEPTION";
      if (match[0] === match[0].toUpperCase()) return "Reception";
      return "reception";
    });
}

/**
 * Normalizes album names for dashboard & display headers with consistent Title Case
 * (e.g., "fun" -> "Fun", "getting ready" -> "Getting Ready", "PORTAITS" -> "Portraits")
 * while keeping short uppercase acronyms (like "VIP", "BTS") intact.
 */
export function formatGalleryAlbumTitle(rawName?: string | null): string {
  const typoFixed = formatGalleryAlbumName(rawName);
  if (!typoFixed) return "Collection";

  const smallWords = new Set(["and", "of", "the", "in", "on", "at", "to", "for", "with", "a", "an"]);

  return typoFixed
    .split(" ")
    .map((word, index) => {
      if (!word) return word;
      // Preserve short all-caps acronyms (2-4 letters like VIP, BTS, DJ)
      if (/^[A-Z]{2,4}$/.test(word)) return word;
      // If entire word is uppercase and > 4 chars (e.g., PORTRAITS), convert to Title Case
      if (word === word.toUpperCase() && word.length > 4) {
        return word[0] + word.slice(1).toLowerCase();
      }
      // If word already has intentional internal capitalization (e.g. McDonald, iPhone), keep it
      if (/[a-z][A-Z]/.test(word)) return word;
      const lower = word.toLowerCase();
      if (index > 0 && smallWords.has(lower)) return lower;
      return lower[0].toUpperCase() + lower.slice(1);
    })
    .join(" ");
}

/**
 * Clean singular/plural count formatting (e.g., "1 Photo", "13 Photos", "2 Films").
 */
export function formatMediaCount(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

/**
 * Cleans up a film display title when Caption is absent and only a raw filename exists.
 * Ignores generic placeholder filenames such as "media", "video", or "file".
 */
const GENERIC_MEDIA_NAMES = new Set(["media", "video", "file", "untitled", "download", "clip"]);

export function formatFilmTitle(video: PublicGalleryMedia, fallbackAlbumName?: string | null): string {
  if (video.Caption && video.Caption.trim() && !GENERIC_MEDIA_NAMES.has(video.Caption.trim().toLowerCase())) {
    return formatGalleryAlbumName(video.Caption.trim());
  }
  if (video.File_Name && video.File_Name.trim()) {
    const cleaned = video.File_Name
      .trim()
      .replace(/\.[a-z0-9]{2,5}$/i, "")
      .replace(/[_-]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (cleaned && !GENERIC_MEDIA_NAMES.has(cleaned.toLowerCase())) {
      return formatGalleryAlbumName(cleaned);
    }
  }
  if (fallbackAlbumName) {
    return formatGalleryAlbumName(fallbackAlbumName);
  }
  return "Film";
}

/**
 * Formats optional duration metadata (seconds or "mm:ss") for film cards.
 */
export function formatFilmDuration(raw?: string | number | null): string | null {
  if (raw === null || raw === undefined || raw === "") return null;
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    if (/^\d+:\d{2}(:\d{2})?$/.test(trimmed)) return trimmed;
    const numeric = Number(trimmed);
    if (!Number.isFinite(numeric) || numeric <= 0) return null;
    return formatSeconds(numeric);
  }
  if (typeof raw === "number" && Number.isFinite(raw) && raw > 0) {
    return formatSeconds(raw);
  }
  return null;
}

function formatSeconds(totalSeconds: number): string {
  const secs = Math.round(totalSeconds);
  const hours = Math.floor(secs / 3600);
  const mins = Math.floor((secs % 3600) / 60);
  const rem = secs % 60;
  if (hours > 0) {
    return `${hours}:${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
  }
  return `${mins}:${String(rem).padStart(2, "0")}`;
}
