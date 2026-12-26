export type PackageCurrency = 'USD' | 'CAD' | 'GBP' | 'JMD';

export interface PackageCurrencyMeta {
  code: PackageCurrency;
  symbol: string;
  flag: string;
  label: string;
}

export const PACKAGE_CURRENCIES: Record<PackageCurrency, PackageCurrencyMeta> = {
  USD: { code: 'USD', symbol: '$', flag: '🇺🇸', label: 'USD' },
  CAD: { code: 'CAD', symbol: 'CA$', flag: '🇨🇦', label: 'CAD' },
  GBP: { code: 'GBP', symbol: '£', flag: '🇬🇧', label: 'GBP' },
  JMD: { code: 'JMD', symbol: 'J$', flag: '🇯🇲', label: 'JMD' },
};

export interface CuratedCollection {
  id: number;
  name: string;
  duration: string;
  description: string;
  priceUsd: number;
  inclusions: string[];
  heroImageUrl?: string | null;
  sessionType?: string | null;
  serviceType?: string | null;
}

export interface CoverageTier {
  hours: number;
  label: string;
  subtitle: string;
  priceUsd: number;
}

export interface PackageAddon {
  id: string;
  name: string;
  description: string;
  priceUsd: number;
  category?: string;
}

export const DEFAULT_COVERAGE_TIERS: CoverageTier[] = [
  { hours: 4, label: '4 Hours', subtitle: 'Ceremony and portraits', priceUsd: 1600 },
  { hours: 8, label: '8 Hours', subtitle: 'Prep through dinner & speeches', priceUsd: 2900 },
  { hours: 9, label: '9 Hours', subtitle: 'Prep through first dances', priceUsd: 3250 },
  { hours: 10, label: '10 Hours', subtitle: 'Full timeline coverage', priceUsd: 3600 },
  { hours: 12, label: '12 Hours', subtitle: 'Extended multi-location day', priceUsd: 4250 },
];

export const DEFAULT_PACKAGE_ADDONS: PackageAddon[] = [
  {
    id: 'second-photographer',
    name: 'Second Photographer',
    description: 'Simultaneous coverage of both partners getting ready, ceremony angles, and cocktail hour candids.',
    priceUsd: 650,
    category: 'Coverage',
  },
  {
    id: 'drone-aerial',
    name: 'Drone / Aerial Coverage',
    description: 'Aerial venue views and wide landscape portraits (weather and airspace permitting).',
    priceUsd: 450,
    category: 'Coverage',
  },
  {
    id: 'linen-album',
    name: 'Linen Lay-Flat Album',
    description: '10×10 lay-flat fine-art album with 20 archival spreads and custom cover debossing.',
    priceUsd: 850,
    category: 'Prints',
  },
  {
    id: 'engagement-session',
    name: 'Pre-Wedding Engagement Session',
    description: '90-minute outdoor session with 60+ retouched high-resolution images.',
    priceUsd: 550,
    category: 'Sessions',
  },
  {
    id: 'rehearsal-dinner',
    name: 'Rehearsal Dinner Coverage',
    description: '2.5 hours of documentary coverage for welcome drinks and toasts.',
    priceUsd: 750,
    category: 'Coverage',
  },
  {
    id: 'next-day-sneak-peek',
    name: 'Next-Day Sneak Peek Gallery',
    description: '25 edited highlight photos delivered within 24 hours of your event.',
    priceUsd: 300,
    category: 'Delivery',
  },
];

export const EDITORIAL_TIER_COPY: Record<string, { description: string; fallbackImage: string }> = {
  essential: {
    description:
      'A relaxed two-hour session with up to two outfit changes. Includes 20 retouched, high-resolution images delivered in an online gallery.',
    fallbackImage: '/images/collections/essential.jpg',
  },
  reserve: {
    description:
      'Built for elopements and intimate ceremonies. Covers your vows, immediate family portraits, and a portrait session for the two of you.',
    fallbackImage: '/images/collections/reserve.jpg',
  },
  signature: {
    description:
      'Our most booked wedding package. Covers the core timeline from getting ready through the ceremony, portraits, and early reception highlights.',
    fallbackImage: '/images/collections/signature.jpg',
  },
  deluxe: {
    description:
      'Full-day coverage from morning prep to the dance floor. Includes two photographers so both sides of the day are covered at once.',
    fallbackImage: '/images/collections/deluxe.jpg',
  },
};

export function toEditorialTitleCase(raw: string): string {
  const cleaned = String(raw || '').trim().replace(/\s+/g, ' ');
  if (!cleaned) return 'Collection';
  return cleaned
    .split(' ')
    .map((word) => {
      if (!word) return '';
      if (/^[A-Z0-9&/+.-]{1,3}$/.test(word) && word.length <= 2) return word;
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(' ');
}

export function normalizeInclusionLine(raw: string): string {
  let line = String(raw || '')
    .replace(/^[-*•]\s*/, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!line) return '';

  // Fix common studio typos and formatting
  line = line.replace(/\b2\s+photographer\b(?!s)/gi, '2 Photographers');
  line = line.replace(/\b(\d+)\s+photos?\b/gi, (_, n) => `${n} Photos`);
  line = line.replace(
    /online\s+gallery\s*\/\s*digital\s+download(s)?/gi,
    'Online Gallery & Digital Download'
  );

  // Convert ALL CAPS lines cleanly to Title Case
  const lettersOnly = line.replace(/[^a-zA-Z]/g, '');
  if (lettersOnly.length > 4 && lettersOnly === lettersOnly.toUpperCase()) {
    line = toEditorialTitleCase(line);
  }

  return line;
}

export function getEditorialCollectionDescription(name: string, rawDescription?: string | null): string {
  const key = String(name || '').trim().toLowerCase();
  const preset = EDITORIAL_TIER_COPY[key];
  if (preset) return preset.description;

  const trimmed = String(rawDescription || '').trim();
  return trimmed;
}

export function getCollectionFallbackImage(name: string, index = 0): string {
  const key = String(name || '').trim().toLowerCase();
  if (EDITORIAL_TIER_COPY[key]?.fallbackImage) {
    return EDITORIAL_TIER_COPY[key].fallbackImage;
  }
  const cycle = [
    '/images/collections/essential.jpg',
    '/images/collections/reserve.jpg',
    '/images/collections/signature.jpg',
    '/images/collections/deluxe.jpg',
  ];
  return cycle[index % cycle.length];
}

export interface PricingLineItem {
  id: string;
  label: string;
  detail?: string;
  amountUsd: number;
  amountConverted: number;
  kind: 'base' | 'addon';
}

export interface PackageQuoteCalculation {
  mode: 'collection' | 'custom';
  currency: PackageCurrency;
  fxRate: number;
  lineItems: PricingLineItem[];
  subtotalUsd: number;
  subtotalConverted: number;
  retainerPct: number;
  retainerUsd: number;
  retainerConverted: number;
  balanceUsd: number;
  balanceConverted: number;
  totalUsd: number;
  totalConverted: number;
}

export interface CalculatePackageQuoteInput {
  mode: 'collection' | 'custom';
  selectedCollection: CuratedCollection | null;
  selectedHours: number;
  coverageTiers?: CoverageTier[];
  selectedAddonIds: string[];
  availableAddons: PackageAddon[];
  retainerPct?: number;
  currency?: PackageCurrency;
  rates?: Partial<Record<PackageCurrency, number>>;
}

export const DEFAULT_JMD_RATE = 158.5;

export function roundMoney(value: number): number {
  return Math.round((Number(value) || 0) * 100) / 100;
}

export function getPackageFxRate(
  currency: PackageCurrency,
  rates?: Partial<Record<PackageCurrency, number>>
): number {
  if (currency === 'USD') return 1;
  const fromMap = Number(rates?.[currency]);
  if (Number.isFinite(fromMap) && fromMap > 0) return fromMap;
  if (currency === 'CAD') return 1.42;
  if (currency === 'GBP') return 0.81;
  if (currency === 'JMD') return DEFAULT_JMD_RATE;
  return 1;
}

export function convertUsdAmount(
  usdAmount: number,
  currency: PackageCurrency,
  rates?: Partial<Record<PackageCurrency, number>>
): number {
  const rate = getPackageFxRate(currency, rates);
  return roundMoney((Number(usdAmount) || 0) * rate);
}

export function formatPackagePrice(
  amount: number,
  currency: PackageCurrency,
  options?: { showCode?: boolean; decimals?: number }
): string {
  const meta = PACKAGE_CURRENCIES[currency] || PACKAGE_CURRENCIES.USD;
  const num = Number(amount) || 0;
  const decimals =
    options?.decimals !== undefined
      ? options.decimals
      : Math.abs(num - Math.round(num)) > 0.004
        ? 2
        : 0;
  const formatted = num.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  const showCode = options?.showCode ?? currency !== 'USD';
  return showCode ? `${meta.symbol}${formatted} ${meta.code}` : `${meta.symbol}${formatted}`;
}

export function parsePackageInclusions(raw: string | string[] | null | undefined): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw.map((s) => normalizeInclusionLine(String(s || ''))).filter(Boolean);
  }
  const trimmed = String(raw).trim();
  if (!trimmed) return [];
  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.map((s) => normalizeInclusionLine(String(s || ''))).filter(Boolean);
      }
    } catch {
      // fall through to newline split
    }
  }
  return trimmed
    .split(/\r?\n|•/)
    .map((line) => normalizeInclusionLine(line))
    .filter(Boolean);
}

/**
 * Pure, deterministic pricing calculator for Curated Collections & Custom Package Builder.
 */
export function calculatePackageQuote(input: CalculatePackageQuoteInput): PackageQuoteCalculation {
  const currency: PackageCurrency = input.currency || 'USD';
  const fxRate = getPackageFxRate(currency, input.rates);
  const tiers = input.coverageTiers?.length ? input.coverageTiers : DEFAULT_COVERAGE_TIERS;
  const retainerPct = Math.max(
    0,
    Math.min(100, Number.isFinite(Number(input.retainerPct)) ? Number(input.retainerPct) : 50)
  );

  const lineItems: PricingLineItem[] = [];

  if (input.mode === 'collection' && input.selectedCollection) {
    const baseUsd = roundMoney(Math.max(0, Number(input.selectedCollection.priceUsd) || 0));
    lineItems.push({
      id: `collection-${input.selectedCollection.id}`,
      label: input.selectedCollection.name,
      detail: input.selectedCollection.duration || 'Curated Collection',
      amountUsd: baseUsd,
      amountConverted: roundMoney(baseUsd * fxRate),
      kind: 'base',
    });
  } else {
    const matchedTier =
      tiers.find((t) => t.hours === input.selectedHours) || tiers[1] || tiers[0];
    const baseUsd = roundMoney(Math.max(0, Number(matchedTier?.priceUsd) || 0));
    lineItems.push({
      id: `coverage-${matchedTier.hours}h`,
      label: `Custom Coverage — ${matchedTier.label}`,
      detail: matchedTier.subtitle,
      amountUsd: baseUsd,
      amountConverted: roundMoney(baseUsd * fxRate),
      kind: 'base',
    });
  }

  const addonSet = new Set(input.selectedAddonIds || []);
  for (const addon of input.availableAddons || []) {
    if (!addonSet.has(addon.id)) continue;
    const priceUsd = roundMoney(Math.max(0, Number(addon.priceUsd) || 0));
    lineItems.push({
      id: addon.id,
      label: addon.name,
      detail: addon.description,
      amountUsd: priceUsd,
      amountConverted: roundMoney(priceUsd * fxRate),
      kind: 'addon',
    });
  }

  const subtotalUsd = roundMoney(lineItems.reduce((sum, item) => sum + item.amountUsd, 0));
  const subtotalConverted = roundMoney(subtotalUsd * fxRate);
  const totalUsd = subtotalUsd;
  const totalConverted = subtotalConverted;
  const retainerUsd = roundMoney((totalUsd * retainerPct) / 100);
  const retainerConverted = roundMoney(retainerUsd * fxRate);
  const balanceUsd = roundMoney(Math.max(0, totalUsd - retainerUsd));
  const balanceConverted = roundMoney(Math.max(0, totalConverted - retainerConverted));

  return {
    mode: input.mode,
    currency,
    fxRate,
    lineItems,
    subtotalUsd,
    subtotalConverted,
    retainerPct,
    retainerUsd,
    retainerConverted,
    balanceUsd,
    balanceConverted,
    totalUsd,
    totalConverted,
  };
}

export function buildBookingContinueUrl(params: {
  userId?: string | null;
  businessSlug?: string | null;
  quote: PackageQuoteCalculation;
  selectedCollectionId?: number | null;
  selectedHours: number;
  selectedAddonIds: string[];
  clientName?: string;
  eventDate?: string;
}): string {
  const qs = new URLSearchParams();
  if (params.userId) qs.set('userId', params.userId);
  if (params.selectedCollectionId && params.quote.mode === 'collection') {
    qs.set('packageId', String(params.selectedCollectionId));
  } else {
    qs.set('customHours', String(params.selectedHours));
  }
  if (params.selectedAddonIds.length > 0) {
    qs.set('addons', params.selectedAddonIds.join(','));
  }
  if (params.quote.currency !== 'USD') {
    qs.set('currency', params.quote.currency);
  }
  if (params.clientName?.trim()) {
    qs.set('clientName', params.clientName.trim());
  }
  if (params.eventDate?.trim()) {
    qs.set('eventDate', params.eventDate.trim());
  }
  qs.set('estimatedTotal', String(params.quote.totalUsd));

  return `/booking?${qs.toString()}`;
}
