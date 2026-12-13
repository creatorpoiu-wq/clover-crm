export interface StudioPromoCode {
  code: string;
  type: 'percent' | 'fixed';
  value: number;
  active: boolean;
}

export interface StudioBillingDefaults {
  defaultTaxRatePct: number;
  enableTips: boolean;
  lateFeeEnabled: boolean;
  lateFeeAmount: number;
  lateFeeGraceDays: number;
  promoCodes: StudioPromoCode[];
}

export interface InvoicePricingInput {
  subtotal: number;
  taxRatePct?: number;
  tipAmount?: number;
  promoCode?: string | null;
  availablePromoCodes?: StudioPromoCode[];
  lateFeeAmount?: number;
}

export interface InvoicePricingResult {
  subtotal: number;
  discountAmount: number;
  appliedPromoCode: string | null;
  taxableSubtotal: number;
  taxRatePct: number;
  taxAmount: number;
  lateFeeAmount: number;
  tipAmount: number;
  grandTotal: number;
}

export const DEFAULT_BILLING_DEFAULTS: StudioBillingDefaults = {
  defaultTaxRatePct: 0,
  enableTips: false,
  lateFeeEnabled: false,
  lateFeeAmount: 0,
  lateFeeGraceDays: 3,
  promoCodes: [],
};

export function roundMoney(val: number): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100) / 100;
}

export function normalizeBillingDefaults(raw: any): StudioBillingDefaults {
  const promos: StudioPromoCode[] = Array.isArray(raw?.promoCodes)
    ? raw.promoCodes
        .map((p: any) => ({
          code: String(p?.code || '')
            .trim()
            .toUpperCase(),
          type: (p?.type === 'fixed' ? 'fixed' : 'percent') as 'percent' | 'fixed',
          value: Math.max(0, roundMoney(Number(p?.value) || 0)),
          active: p?.active !== false,
        }))
        .filter((p: StudioPromoCode) => p.code.length > 0 && p.value > 0)
    : [];

  return {
    defaultTaxRatePct: Math.max(
      0,
      Math.min(50, roundMoney(Number(raw?.defaultTaxRatePct) || 0))
    ),
    enableTips: Boolean(raw?.enableTips),
    lateFeeEnabled: Boolean(raw?.lateFeeEnabled),
    lateFeeAmount: Math.max(0, roundMoney(Number(raw?.lateFeeAmount) || 0)),
    lateFeeGraceDays: Math.max(
      0,
      Math.min(60, Math.round(Number(raw?.lateFeeGraceDays ?? 3)))
    ),
    promoCodes: promos,
  };
}

export function findValidPromoCode(
  code?: string | null,
  availablePromoCodes?: StudioPromoCode[]
): StudioPromoCode | null {
  const clean = String(code || '')
    .trim()
    .toUpperCase();
  if (!clean || !Array.isArray(availablePromoCodes)) return null;
  return (
    availablePromoCodes.find(
      (p) => p.active !== false && String(p.code || '').trim().toUpperCase() === clean && p.value > 0
    ) || null
  );
}

export function isInvoicePastGracePeriod(
  dueDate?: string | null,
  graceDays = 0,
  status?: string | null
): boolean {
  if (!dueDate) return false;
  const st = String(status || '').toLowerCase();
  if (st === 'paid' || st === 'cancelled' || st === 'draft') return false;
  const dueOnly = String(dueDate).split('T')[0];
  const parts = dueOnly.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return false;
  const dueMs = Date.UTC(parts[0], parts[1] - 1, parts[2]) + Math.max(0, graceDays) * 86400000;
  const now = new Date();
  const todayMs = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return todayMs > dueMs;
}

export function calculateInvoiceTotals(input: InvoicePricingInput): InvoicePricingResult {
  const subtotal = Math.max(0, roundMoney(input.subtotal));
  const taxRatePct = Math.max(0, Math.min(50, roundMoney(Number(input.taxRatePct) || 0)));
  const tipAmount = Math.max(0, roundMoney(Number(input.tipAmount) || 0));
  const lateFeeAmount = Math.max(0, roundMoney(Number(input.lateFeeAmount) || 0));

  const promo = findValidPromoCode(input.promoCode, input.availablePromoCodes);
  let discountAmount = 0;
  if (promo && subtotal > 0) {
    if (promo.type === 'percent') {
      const pct = Math.min(100, Math.max(0, promo.value));
      discountAmount = roundMoney((subtotal * pct) / 100);
    } else {
      discountAmount = roundMoney(Math.min(subtotal, promo.value));
    }
  }

  const taxableSubtotal = Math.max(0, roundMoney(subtotal - discountAmount));
  const taxAmount = roundMoney((taxableSubtotal * taxRatePct) / 100);
  const grandTotal = Math.max(
    0,
    roundMoney(taxableSubtotal + taxAmount + lateFeeAmount + tipAmount)
  );

  return {
    subtotal,
    discountAmount,
    appliedPromoCode: promo ? promo.code : null,
    taxableSubtotal,
    taxRatePct,
    taxAmount,
    lateFeeAmount,
    tipAmount,
    grandTotal,
  };
}
