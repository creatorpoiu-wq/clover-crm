'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  CURRENCY_META,
  DEFAULT_CURRENCY_CONFIG,
  FALLBACK_MID_RATES,
  convertFromUsd,
  formatCurrencyAmount,
  normalizeCurrencyCode,
  type FxRatesSnapshot,
  type StudioCurrencyConfig,
  type SupportedCurrency,
} from '@/lib/currency';

const STORAGE_KEY = 'clover_client_currency';

const DEFAULT_SNAPSHOT: FxRatesSnapshot = {
  base: 'USD',
  rates: {
    USD: 1,
    CAD: Math.round(FALLBACK_MID_RATES.CAD * 1.025 * 10000) / 10000,
    GBP: Math.round(FALLBACK_MID_RATES.GBP * 1.025 * 10000) / 10000,
  },
  midMarketRates: { ...FALLBACK_MID_RATES },
  source: 'RBC Daily FX',
  asOfDate: new Date().toISOString().slice(0, 10),
  rbcSpreadPct: 2.5,
  isManualCad: false,
  isManualGbp: false,
};

export interface UseCurrencyConverterOptions {
  userId?: string | null;
  businessSlug?: string | null;
  slug?: string | null;
  gallerySlug?: string | null;
  inquiryId?: string | null;
}

export function useCurrencyConverter(opts?: UseCurrencyConverterOptions) {
  const [currency, setCurrencyState] = useState<SupportedCurrency>('USD');
  const [fx, setFx] = useState<FxRatesSnapshot>(DEFAULT_SNAPSHOT);
  const [config, setConfig] = useState<StudioCurrencyConfig>(DEFAULT_CURRENCY_CONFIG);
  const [loading, setLoading] = useState(true);

  const userId = opts?.userId || '';
  const businessSlug = opts?.businessSlug || '';
  const slug = opts?.slug || '';
  const gallerySlug = opts?.gallerySlug || '';
  const inquiryId = opts?.inquiryId || '';

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams();
    if (userId) params.set('userId', userId);
    if (businessSlug) params.set('businessSlug', businessSlug);
    if (slug) params.set('slug', slug);
    if (gallerySlug) params.set('gallerySlug', gallerySlug);
    if (inquiryId) params.set('inquiryId', inquiryId);

    const qs = params.toString();
    fetch(`/api/fx-rates${qs ? `?${qs}` : ''}`)
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        if (data?.success && data.fx) {
          setFx(data.fx);
        }
        if (data?.config) {
          setConfig(data.config);
          if (!data.config.enabled) {
            setCurrencyState('USD');
            return;
          }
        }
        try {
          const saved = window.localStorage.getItem(STORAGE_KEY);
          if (saved) {
            setCurrencyState(normalizeCurrencyCode(saved));
          }
        } catch {
          // Ignore storage access errors in private mode / iframes
        }
      })
      .catch(() => {
        // Keep fallback rates
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [userId, businessSlug, slug, gallerySlug, inquiryId]);

  const setCurrency = useCallback((next: SupportedCurrency) => {
    const normalized = normalizeCurrencyCode(next);
    setCurrencyState(normalized);
    try {
      window.localStorage.setItem(STORAGE_KEY, normalized);
    } catch {
      // ignore
    }
  }, []);

  const convert = useCallback(
    (usdAmount: number) => convertFromUsd(usdAmount, currency, fx),
    [currency, fx]
  );

  const format = useCallback(
    (usdAmount: number, options?: { showCode?: boolean; decimals?: number }) => {
      const converted = convertFromUsd(usdAmount, currency, fx);
      return formatCurrencyAmount(converted, currency, options);
    },
    [currency, fx]
  );

  const activeRate = fx.rates[currency] || 1;
  const rateCaption =
    currency === 'USD'
      ? null
      : `1 USD = ${activeRate.toFixed(4)} ${currency} · ${fx.source} (${fx.asOfDate})`;

  return {
    currency,
    setCurrency,
    fx,
    config,
    loading,
    enabled: config.enabled,
    supportedCurrencies: config.supportedCurrencies,
    convert,
    format,
    activeRate,
    isConverted: currency !== 'USD',
    rateCaption,
  };
}

interface CurrencySwitcherProps {
  currency: SupportedCurrency;
  onChange: (currency: SupportedCurrency) => void;
  supportedCurrencies?: SupportedCurrency[];
  fx?: FxRatesSnapshot;
  enabled?: boolean;
  theme?: 'light' | 'dark';
  compact?: boolean;
  showRateCaption?: boolean;
}

export default function CurrencySwitcher({
  currency,
  onChange,
  supportedCurrencies = ['USD', 'CAD', 'GBP'],
  fx,
  enabled = true,
  theme = 'light',
  compact = false,
  showRateCaption = true,
}: CurrencySwitcherProps) {
  if (!enabled || supportedCurrencies.length <= 1) return null;

  const isDark = theme === 'dark';
  const activeRate = fx?.rates?.[currency];

  return (
    <div
      style={{
        display: 'inline-flex',
        flexDirection: 'column',
        alignItems: 'flex-end',
        gap: 4,
      }}
    >
      <div
        role="group"
        aria-label="Select currency"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 2,
          padding: 3,
          borderRadius: 999,
          background: isDark ? 'rgba(255,255,255,0.08)' : '#f1f5f9',
          border: isDark ? '1px solid rgba(255,255,255,0.14)' : '1px solid #e2e8f0',
        }}
      >
        {supportedCurrencies.map((code) => {
          const meta = CURRENCY_META[code];
          const active = currency === code;
          return (
            <button
              key={code}
              type="button"
              onClick={() => onChange(code)}
              aria-pressed={active}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                padding: compact ? '4px 9px' : '5px 11px',
                borderRadius: 999,
                border: 'none',
                cursor: 'pointer',
                fontSize: compact ? '0.72rem' : '0.76rem',
                fontWeight: active ? 700 : 600,
                letterSpacing: '0.02em',
                transition: 'all 0.15s ease',
                background: active
                  ? isDark
                    ? '#ffffff'
                    : '#0f172a'
                  : 'transparent',
                color: active
                  ? isDark
                    ? '#0f172a'
                    : '#ffffff'
                  : isDark
                    ? 'rgba(255,255,255,0.75)'
                    : '#475569',
                boxShadow: active ? '0 1px 3px rgba(0,0,0,0.12)' : 'none',
              }}
            >
              <span aria-hidden="true" style={{ fontSize: compact ? '0.78rem' : '0.84rem' }}>
                {meta.flag}
              </span>
              <span>{meta.code}</span>
            </button>
          );
        })}
      </div>
      {showRateCaption && currency !== 'USD' && activeRate && fx && (
        <span
          style={{
            fontSize: '0.7rem',
            color: isDark ? 'rgba(255,255,255,0.65)' : '#64748b',
            fontWeight: 500,
            whiteSpace: 'nowrap',
          }}
        >
          1 USD = {activeRate.toFixed(4)} {currency} · {fx.source} ({fx.asOfDate})
        </span>
      )}
    </div>
  );
}
