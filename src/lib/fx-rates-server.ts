import type { SupabaseClient } from '@supabase/supabase-js';
import { parseEmailSettingsJson } from '@/lib/app-config-meta';
import {
  DEFAULT_CURRENCY_CONFIG,
  FALLBACK_MID_RATES,
  normalizeCurrencyConfig,
  round4,
  type FxRatesSnapshot,
  type StudioCurrencyConfig,
} from '@/lib/currency';

interface CachedBocRates {
  fetchedAt: number;
  asOfDate: string;
  usdToCad: number;
  usdToGbp: number;
  fromLiveApi: boolean;
}

const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour
let bocCache: CachedBocRates | null = null;

/**
 * Fetches the official daily FX rates from the Bank of Canada Valet API:
 *   FXUSDCAD = CAD per 1 USD
 *   FXGBPCAD = CAD per 1 GBP
 *   USD -> GBP = FXUSDCAD / FXGBPCAD
 */
export async function fetchDailyBankOfCanadaRates(): Promise<CachedBocRates> {
  const now = Date.now();
  if (bocCache && now - bocCache.fetchedAt < CACHE_TTL_MS) {
    return bocCache;
  }

  const todayStr = new Date().toISOString().slice(0, 10);

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const res = await fetch(
      'https://www.bankofcanada.ca/valet/observations/FXUSDCAD,FXGBPCAD/json?recent=1',
      {
        signal: controller.signal,
        next: { revalidate: 3600 },
      }
    );
    clearTimeout(timer);

    if (res.ok) {
      const json = await res.json();
      const obs = Array.isArray(json?.observations)
        ? json.observations[json.observations.length - 1]
        : null;
      const usdCad = Number(obs?.FXUSDCAD?.v);
      const gbpCad = Number(obs?.FXGBPCAD?.v);
      const obsDate = typeof obs?.d === 'string' ? obs.d : todayStr;

      if (Number.isFinite(usdCad) && usdCad > 0 && Number.isFinite(gbpCad) && gbpCad > 0) {
        const result: CachedBocRates = {
          fetchedAt: now,
          asOfDate: obsDate,
          usdToCad: round4(usdCad),
          usdToGbp: round4(usdCad / gbpCad),
          fromLiveApi: true,
        };
        bocCache = result;
        return result;
      }
    }
  } catch (err) {
    console.warn('[FX Rates] Bank of Canada Valet fetch failed, using fallback:', err);
  }

  // Fallback if Bank of Canada API is temporarily unavailable
  if (bocCache) {
    return bocCache;
  }

  return {
    fetchedAt: now,
    asOfDate: todayStr,
    usdToCad: FALLBACK_MID_RATES.CAD,
    usdToGbp: FALLBACK_MID_RATES.GBP,
    fromLiveApi: false,
  };
}

export function buildFxSnapshot(
  boc: CachedBocRates,
  config: StudioCurrencyConfig
): FxRatesSnapshot {
  const spreadMultiplier = 1 + (config.rbcSpreadPct || 0) / 100;
  const computedCad = round4(boc.usdToCad * spreadMultiplier);
  const computedGbp = round4(boc.usdToGbp * spreadMultiplier);

  const isManualCad = config.manualCadRate !== null && config.manualCadRate > 0;
  const isManualGbp = config.manualGbpRate !== null && config.manualGbpRate > 0;

  const cadRate = isManualCad ? config.manualCadRate! : computedCad;
  const gbpRate = isManualGbp ? config.manualGbpRate! : computedGbp;

  let source: string;
  if (isManualCad) {
    source = 'RBC Daily FX (Studio Rate)';
  } else if (boc.fromLiveApi) {
    source =
      config.rbcSpreadPct > 0
        ? `RBC Daily FX (BoC + ${config.rbcSpreadPct}% spread)`
        : 'Bank of Canada Daily FX';
  } else {
    source = 'RBC Daily FX (Cached Reference)';
  }

  return {
    base: 'USD',
    rates: {
      USD: 1,
      CAD: cadRate,
      GBP: gbpRate,
    },
    midMarketRates: {
      USD: 1,
      CAD: boc.usdToCad,
      GBP: boc.usdToGbp,
    },
    source,
    asOfDate: isManualCad && config.manualRateDate ? config.manualRateDate : boc.asOfDate,
    rbcSpreadPct: config.rbcSpreadPct,
    isManualCad,
    isManualGbp,
  };
}

export async function getStudioCurrencyConfig(
  supabase: SupabaseClient,
  userId?: string | null
): Promise<StudioCurrencyConfig> {
  if (!userId) return { ...DEFAULT_CURRENCY_CONFIG };
  try {
    const { data: cfg } = await supabase
      .from('AppConfig')
      .select('Email_Settings')
      .eq('user_id', userId)
      .limit(1)
      .maybeSingle();

    const meta = parseEmailSettingsJson(cfg?.Email_Settings);
    return normalizeCurrencyConfig(meta._currency_config);
  } catch {
    return { ...DEFAULT_CURRENCY_CONFIG };
  }
}

export async function getStudioFxRates(
  supabase: SupabaseClient,
  userId?: string | null
): Promise<{ fx: FxRatesSnapshot; config: StudioCurrencyConfig }> {
  const [boc, config] = await Promise.all([
    fetchDailyBankOfCanadaRates(),
    getStudioCurrencyConfig(supabase, userId),
  ]);
  return {
    fx: buildFxSnapshot(boc, config),
    config,
  };
}
