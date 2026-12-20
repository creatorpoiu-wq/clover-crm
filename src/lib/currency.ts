export type SupportedCurrency = 'USD' | 'CAD' | 'GBP';

export const SUPPORTED_CURRENCIES: SupportedCurrency[] = ['USD', 'CAD', 'GBP'];

export interface CurrencyMeta {
  code: SupportedCurrency;
  label: string;
  symbol: string;
  flag: string;
  name: string;
}

export const CURRENCY_META: Record<SupportedCurrency, CurrencyMeta> = {
  USD: {
    code: 'USD',
    label: 'USD',
    symbol: '$',
    flag: '🇺🇸',
    name: 'US Dollar',
  },
  CAD: {
    code: 'CAD',
    label: 'CAD',
    symbol: 'CA$',
    flag: '🇨🇦',
    name: 'Canadian Dollar',
  },
  GBP: {
    code: 'GBP',
    label: 'GBP',
    symbol: '£',
    flag: '🇬🇧',
    name: 'British Pound',
  },
};

export interface StudioCurrencyConfig {
  enabled: boolean;
  supportedCurrencies: SupportedCurrency[];
  /** Typical RBC retail FX spread over Bank of Canada official daily rate (default 2.5%). */
  rbcSpreadPct: number;
  /** Optional manual USD -> CAD daily RBC rate override. */
  manualCadRate: number | null;
  /** Optional manual USD -> GBP daily rate override. */
  manualGbpRate: number | null;
  /** YYYY-MM-DD date when manual override was last saved. */
  manualRateDate: string | null;
}

export const DEFAULT_CURRENCY_CONFIG: StudioCurrencyConfig = {
  enabled: true,
  supportedCurrencies: ['USD', 'CAD', 'GBP'],
  rbcSpreadPct: 2.5,
  manualCadRate: null,
  manualGbpRate: null,
  manualRateDate: null,
};

export interface FxRatesSnapshot {
  base: 'USD';
  rates: Record<SupportedCurrency, number>;
  midMarketRates: Record<SupportedCurrency, number>;
  source: string;
  asOfDate: string;
  rbcSpreadPct: number;
  isManualCad: boolean;
  isManualGbp: boolean;
}

export const FALLBACK_MID_RATES: Record<SupportedCurrency, number> = {
  USD: 1,
  CAD: 1.39,
  GBP: 0.79,
};

export function normalizeCurrencyCode(raw?: string | null): SupportedCurrency {
  const upper = String(raw || 'USD').trim().toUpperCase();
  if (upper === 'CAD' || upper === 'GBP' || upper === 'USD') {
    return upper;
  }
  return 'USD';
}

export function normalizeCurrencyConfig(raw: unknown): StudioCurrencyConfig {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_CURRENCY_CONFIG };
  }

  const obj = raw as Record<string, unknown>;
  const enabled = obj.enabled === undefined ? true : Boolean(obj.enabled);

  const rawSupported = Array.isArray(obj.supportedCurrencies)
    ? obj.supportedCurrencies
        .map((c: unknown) => String(c || '').trim().toUpperCase())
        .filter((c: string): c is SupportedCurrency =>
          c === 'USD' || c === 'CAD' || c === 'GBP'
        )
    : DEFAULT_CURRENCY_CONFIG.supportedCurrencies;

  const uniqueSupported: SupportedCurrency[] = Array.from(
    new Set<SupportedCurrency>(['USD', ...rawSupported])
  );

  const parsedSpread = Number(obj.rbcSpreadPct);
  const rbcSpreadPct =
    Number.isFinite(parsedSpread) && parsedSpread >= 0 && parsedSpread <= 15
      ? Math.round(parsedSpread * 100) / 100
      : DEFAULT_CURRENCY_CONFIG.rbcSpreadPct;

  const parsedCad =
    obj.manualCadRate === null || obj.manualCadRate === '' || obj.manualCadRate === undefined
      ? null
      : Number(obj.manualCadRate);
  const manualCadRate =
    parsedCad !== null && Number.isFinite(parsedCad) && parsedCad > 0.5 && parsedCad < 5
      ? Math.round(parsedCad * 10000) / 10000
      : null;

  const parsedGbp =
    obj.manualGbpRate === null || obj.manualGbpRate === '' || obj.manualGbpRate === undefined
      ? null
      : Number(obj.manualGbpRate);
  const manualGbpRate =
    parsedGbp !== null && Number.isFinite(parsedGbp) && parsedGbp > 0.2 && parsedGbp < 5
      ? Math.round(parsedGbp * 10000) / 10000
      : null;

  const manualRateDate =
    typeof obj.manualRateDate === 'string' && obj.manualRateDate.trim()
      ? obj.manualRateDate.trim().slice(0, 10)
      : null;

  return {
    enabled,
    supportedCurrencies: uniqueSupported,
    rbcSpreadPct,
    manualCadRate,
    manualGbpRate,
    manualRateDate,
  };
}

export function round2(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}

export function round4(n: number): number {
  return Math.round((Number(n) || 0) * 10000) / 10000;
}

export function getRateForCurrency(
  currency: SupportedCurrency,
  fx?: FxRatesSnapshot | Record<SupportedCurrency, number> | null
): number {
  if (currency === 'USD') return 1;
  if (!fx) return FALLBACK_MID_RATES[currency];
  const rates = 'rates' in fx ? fx.rates : fx;
  const val = Number(rates?.[currency]);
  return Number.isFinite(val) && val > 0 ? val : FALLBACK_MID_RATES[currency];
}

export function convertFromUsd(
  usdAmount: number,
  currency: SupportedCurrency,
  fx?: FxRatesSnapshot | Record<SupportedCurrency, number> | null
): number {
  const clean = Number(usdAmount) || 0;
  if (currency === 'USD') return round2(clean);
  const rate = getRateForCurrency(currency, fx);
  return round2(clean * rate);
}

export function formatCurrencyAmount(
  amount: number,
  currency: SupportedCurrency,
  options?: {
    showCode?: boolean;
    decimals?: number;
  }
): string {
  const meta = CURRENCY_META[currency] || CURRENCY_META.USD;
  const num = Number(amount) || 0;
  const decimals =
    options?.decimals !== undefined
      ? options.decimals
      : Math.abs(num - Math.round(num)) > 0.004
        ? 2
        : 0;

  const formattedNum = num.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

  const showCode = options?.showCode ?? currency !== 'USD';
  return showCode
    ? `${meta.symbol}${formattedNum} ${meta.code}`
    : `${meta.symbol}${formattedNum}`;
}

export function formatUsdInCurrency(
  usdAmount: number,
  currency: SupportedCurrency,
  fx?: FxRatesSnapshot | Record<SupportedCurrency, number> | null,
  options?: {
    showCode?: boolean;
    decimals?: number;
  }
): string {
  const converted = convertFromUsd(usdAmount, currency, fx);
  return formatCurrencyAmount(converted, currency, options);
}
