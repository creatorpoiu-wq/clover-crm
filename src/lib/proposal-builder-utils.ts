export interface ProposalPackageRecord {
  Package_ID: number;
  Name: string;
  Price: number;
  Duration?: string | null;
  Items?: string | null;
  Sessions?: {
    Service_Type?: string | null;
    Session_Type?: string | null;
  } | null;
}

export interface ReadinessItem {
  id: "client" | "package" | "questionnaire" | "contract";
  label: string;
  ready: boolean;
  detail: string;
  warning?: string;
  targetSectionId: string;
}

export const PROPOSAL_NOTE_STARTERS = [
  {
    id: "wedding-greeting",
    label: "+ Warm Wedding Greeting",
    text: "Hi [Name],\n\nThank you so much for reaching out about your wedding day! After reviewing your details, I put together this custom proposal tailored to your vision and coverage needs.",
  },
  {
    id: "destination-resort",
    label: "+ Destination / Resort Note",
    text: "We love photographing destination and resort celebrations and will work closely with you to plan your timeline around the best golden-hour light at your venue.",
  },
  {
    id: "next-steps",
    label: "+ Next Steps Reassurance",
    text: "Once you review everything below, you can complete the quick questionnaire, sign your agreement digitally, and submit your retainer right here to officially reserve your date.",
  },
] as const;

export function formatCurrency(amount: number | string | null | undefined): string {
  const num = Number(amount);
  if (!Number.isFinite(num)) return "$0";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: num % 1 === 0 ? 0 : 2,
  }).format(num);
}

/**
 * Formats a package option label for `<select>` while disambiguating duplicate names
 * (e.g., multiple "Deluxe" or "Essential" packages) using duration, service/tier, or summary.
 */
export function formatPackageOptionLabel(
  pkg: ProposalPackageRecord,
  duplicateNameSet: Set<string>
): string {
  const name = (pkg.Name || "Untitled Package").trim();
  const priceStr = formatCurrency(pkg.Price);
  const duration = (pkg.Duration || "").trim();
  const serviceTier = (
    pkg.Sessions?.Service_Type ||
    pkg.Sessions?.Session_Type ||
    ""
  ).trim();
  const isDuplicate = duplicateNameSet.has(name.toLowerCase());

  const extras: string[] = [];
  if (duration) extras.push(duration);
  if (isDuplicate && serviceTier) {
    extras.push(serviceTier);
  } else if (isDuplicate && !duration && pkg.Items) {
    const firstItem = pkg.Items.split("\n")
      .map((s) => s.trim())
      .find(Boolean);
    if (firstItem) {
      extras.push(firstItem.length > 28 ? `${firstItem.slice(0, 26)}…` : firstItem);
    }
  } else if (serviceTier && !duration) {
    extras.push(serviceTier);
  }

  return extras.length > 0
    ? `${name} — ${priceStr} (${extras.join(" • ")})`
    : `${name} — ${priceStr}`;
}

export function getDuplicatePackageNames(
  packages: ProposalPackageRecord[]
): Set<string> {
  const counts = new Map<string, number>();
  packages.forEach((p) => {
    const key = (p.Name || "").trim().toLowerCase();
    if (!key) return;
    counts.set(key, (counts.get(key) || 0) + 1);
  });
  const dupes = new Set<string>();
  counts.forEach((count, key) => {
    if (count > 1) dupes.add(key);
  });
  return dupes;
}

export function getPackageHighlights(items?: string | null): string[] {
  if (!items) return [];
  return items
    .split("\n")
    .map((line) => line.replace(/^[-•*]\s*/, "").trim())
    .filter(Boolean);
}
