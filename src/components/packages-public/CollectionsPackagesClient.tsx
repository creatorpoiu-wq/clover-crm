'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  Clock,
  Download,
  ArrowRight,
  Sparkles,
  Calendar,
  User,
  Mail,
  Sliders,
  Layers,
  Loader2,
  X,
} from 'lucide-react';
import {
  DEFAULT_COVERAGE_TIERS,
  DEFAULT_PACKAGE_ADDONS,
  PACKAGE_CURRENCIES,
  buildBookingContinueUrl,
  calculatePackageQuote,
  convertUsdAmount,
  formatPackagePrice,
  type CuratedCollection,
  type PackageAddon,
  type PackageCurrency,
} from '@/utils/packagePricing';
import { downloadPackageQuotePdf } from '@/lib/package-quote-pdf';

interface StudioInfo {
  userId: string;
  companyName: string;
  logoUrl: string | null;
  contactEmail: string | null;
  phone: string | null;
  website: string | null;
  businessAddress: string | null;
  brandColor: string;
  businessSlug: string;
}

interface PublicPackagesPayload {
  studio: StudioInfo;
  collections: CuratedCollection[];
  addons: PackageAddon[];
  retainerPct: number;
  currency: {
    enabled: boolean;
    rates: Partial<Record<PackageCurrency, number>>;
    source: string;
    asOfDate: string;
  };
}

interface CollectionsPackagesClientProps {
  studioSlug?: string;
}

const CURRENCY_ORDER: PackageCurrency[] = ['USD', 'CAD', 'GBP', 'JMD'];

function getStudioMonogram(name: string): string {
  const words = (name || 'S').trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return (words[0]?.slice(0, 2) || 'ST').toUpperCase();
}

export default function CollectionsPackagesClient({
  studioSlug,
}: CollectionsPackagesClientProps) {
  const [data, setData] = useState<PublicPackagesPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Configurator state
  const [mode, setMode] = useState<'collection' | 'custom'>('collection');
  const [selectedCollectionId, setSelectedCollectionId] = useState<number | null>(null);
  const [selectedHours, setSelectedHours] = useState<number>(8);
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([]);
  const [currency, setCurrency] = useState<PackageCurrency>('USD');
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [clientName, setClientName] = useState('');
  const [eventDate, setEventDate] = useState('');

  // PDF Export state
  const [exportingPdf, setExportingPdf] = useState(false);
  const [pdfToast, setPdfToast] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const qs = new URLSearchParams();
    if (studioSlug) qs.set('studioSlug', studioSlug);

    fetch(`/api/public-packages${qs.toString() ? `?${qs.toString()}` : ''}`)
      .then((res) => res.json())
      .then((json) => {
        if (cancelled) return;
        if (!json?.success || !json.studio) {
          setError(json?.error || 'Could not load studio packages.');
          return;
        }
        setData(json as PublicPackagesPayload);
        if (Array.isArray(json.collections) && json.collections.length > 0) {
          setSelectedCollectionId(json.collections[0].id);
          setMode('collection');
        } else {
          setMode('custom');
        }
      })
      .catch(() => {
        if (!cancelled) setError('Unable to load studio packages right now.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [studioSlug]);

  const collections = useMemo(() => data?.collections || [], [data]);
  const addons = useMemo(
    () => (data?.addons?.length ? data.addons : DEFAULT_PACKAGE_ADDONS),
    [data]
  );

  const categories = useMemo(() => {
    const types = Array.from(
      new Set(collections.map((c) => c.sessionType).filter(Boolean) as string[])
    );
    return types.length > 1 ? ['All', ...types] : [];
  }, [collections]);

  const filteredCollections = useMemo(() => {
    if (activeCategory === 'All') return collections;
    return collections.filter((c) => c.sessionType === activeCategory);
  }, [collections, activeCategory]);

  const selectedCollection = useMemo(
    () => collections.find((c) => c.id === selectedCollectionId) || null,
    [collections, selectedCollectionId]
  );

  const rates = data?.currency?.rates;
  const retainerPct = data?.retainerPct ?? 30;

  const quote = useMemo(
    () =>
      calculatePackageQuote({
        mode,
        selectedCollection,
        selectedHours,
        coverageTiers: DEFAULT_COVERAGE_TIERS,
        selectedAddonIds,
        availableAddons: addons,
        retainerPct,
        currency,
        rates,
      }),
    [mode, selectedCollection, selectedHours, selectedAddonIds, addons, retainerPct, currency, rates]
  );

  const toggleAddon = (id: string) => {
    setSelectedAddonIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectCollection = (col: CuratedCollection) => {
    setSelectedCollectionId(col.id);
    setMode('collection');
  };

  const handleExportPdf = async () => {
    if (!data?.studio) return;
    setExportingPdf(true);
    try {
      const fxNote =
        currency !== 'USD' && data.currency?.source
          ? `${data.currency.source} (${data.currency.asOfDate})`
          : null;
      const filename = await downloadPackageQuotePdf({
        studio: data.studio,
        quote,
        clientName,
        eventDate,
        fxSourceNote: fxNote,
      });
      setPdfToast(`Saved ${filename}`);
      window.setTimeout(() => setPdfToast(null), 3500);
    } catch {
      setPdfToast('Could not generate PDF. Please try again.');
      window.setTimeout(() => setPdfToast(null), 3500);
    } finally {
      setExportingPdf(false);
    }
  };

  const continueUrl = useMemo(
    () =>
      buildBookingContinueUrl({
        userId: data?.studio?.userId,
        businessSlug: data?.studio?.businessSlug,
        quote,
        selectedCollectionId,
        selectedHours,
        selectedAddonIds,
        clientName,
        eventDate,
      }),
    [data?.studio?.userId, data?.studio?.businessSlug, quote, selectedCollectionId, selectedHours, selectedAddonIds, clientName, eventDate]
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3 text-[#1B4D3E]">
          <Loader2 size={28} className="animate-spin" />
          <p className="text-sm font-medium text-stone-500">Loading collections…</p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-stone-200 rounded-2xl p-8 text-center shadow-xs">
          <h1 className="font-serif text-2xl font-bold text-stone-900 mb-2">
            Collections Unavailable
          </h1>
          <p className="text-sm text-stone-500 m-0">
            {error || 'We could not find packages for this studio.'}
          </p>
        </div>
      </div>
    );
  }

  const { studio } = data;
  const monogram = getStudioMonogram(studio.companyName);
  const contactHref = studio.contactEmail
    ? `mailto:${studio.contactEmail}?subject=${encodeURIComponent(`Package Inquiry — ${studio.companyName}`)}`
    : continueUrl;

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-stone-900 overflow-x-clip pb-28 lg:pb-16">
      {/* Studio Brand Header */}
      <header className="sticky top-0 z-30 bg-[#FAF9F6]/92 backdrop-blur-md border-b border-stone-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between gap-4">
          <a href="#collections" className="flex items-center gap-3 min-w-0 no-underline">
            {studio.logoUrl ? (
              <img
                src={studio.logoUrl}
                alt={studio.companyName}
                className="h-9 sm:h-10 w-auto max-w-[160px] object-contain"
              />
            ) : (
              <div className="w-9 h-9 rounded-full bg-[#1B4D3E] text-white flex items-center justify-center font-serif text-sm font-bold shrink-0">
                {monogram}
              </div>
            )}
            <span className="font-serif text-lg sm:text-xl font-bold tracking-tight text-stone-900 truncate">
              {studio.companyName}
            </span>
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-stone-600">
            <a href="#collections" className="hover:text-[#1B4D3E] transition-colors no-underline text-stone-600">
              Packages
            </a>
            <a href="#custom-builder" className="hover:text-[#1B4D3E] transition-colors no-underline text-stone-600">
              Custom Builder
            </a>
            <a href={contactHref} className="hover:text-[#1B4D3E] transition-colors no-underline text-stone-600">
              Contact Studio
            </a>
            <Link
              href={continueUrl}
              className="px-4 py-2 rounded-full bg-[#1B4D3E] hover:bg-[#143B2F] text-white text-xs font-bold tracking-wide transition-colors no-underline"
            >
              Book Consultation
            </Link>
          </nav>

          <Link
            href={continueUrl}
            className="md:hidden px-3.5 py-2 rounded-full bg-[#1B4D3E] text-white text-xs font-bold no-underline shrink-0"
          >
            Book
          </Link>
        </div>
      </header>

      {/* Editorial Intro + Currency Bar */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14 pb-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-[#1B4D3E] mb-3">
              <Sparkles size={13} /> Investment &amp; Collections
            </div>
            <h1 className="font-serif text-3xl sm:text-5xl font-bold tracking-tight text-stone-900 leading-[1.12] m-0">
              Collections &amp; Custom Packages
            </h1>
            <p className="text-sm sm:text-base text-stone-600 mt-3 leading-relaxed m-0">
              Explore our curated photography collections below or tailor your own coverage hours and heirloom add-ons. Download a branded PDF quote anytime.
            </p>
          </div>

          {/* Currency Selector */}
          <div className="flex flex-col items-start md:items-end gap-1.5 shrink-0">
            <div
              role="group"
              aria-label="Select quote currency"
              className="inline-flex items-center gap-1 p-1 rounded-full bg-white border border-stone-200 shadow-2xs"
            >
              {CURRENCY_ORDER.map((code) => {
                const meta = PACKAGE_CURRENCIES[code];
                const active = currency === code;
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setCurrency(code)}
                    aria-pressed={active}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer border-0 flex items-center gap-1 ${
                      active
                        ? 'bg-[#1B4D3E] text-white shadow-xs'
                        : 'bg-transparent text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    <span aria-hidden="true">{meta.flag}</span>
                    <span>{meta.code}</span>
                  </button>
                );
              })}
            </div>
            {currency !== 'USD' && (
              <span className="text-[11px] text-stone-500">
                1 USD = {quote.fxRate.toFixed(currency === 'JMD' ? 2 : 4)} {currency}
                {currency !== 'JMD' && data.currency?.source ? ` · ${data.currency.source}` : ''}
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Main Two-Column Content + Sticky Summary Sidebar */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* LEFT COLUMN (8 cols) */}
          <div className="lg:col-span-8 space-y-12 min-w-0">
            {/* 1. CURATED COLLECTIONS GRID */}
            {collections.length > 0 && (
              <section id="collections" className="scroll-mt-24 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-serif text-2xl sm:text-3xl font-bold text-stone-900 m-0 flex items-center gap-2.5">
                      <Layers size={22} className="text-[#1B4D3E]" /> Curated Collections
                    </h2>
                    <p className="text-sm text-stone-500 mt-1 m-0">
                      Select a signature collection as your base, then optionally layer on add-ons below.
                    </p>
                  </div>

                  {categories.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {categories.map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setActiveCategory(cat)}
                          className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                            activeCategory === cat
                              ? 'bg-[#1B4D3E] border-[#1B4D3E] text-white'
                              : 'bg-white border-stone-200 text-stone-600 hover:border-stone-400'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {filteredCollections.map((col) => {
                    const isSelected = mode === 'collection' && selectedCollectionId === col.id;
                    const displayPrice = formatPackagePrice(
                      convertUsdAmount(col.priceUsd, currency, rates),
                      currency
                    );

                    return (
                      <article
                        key={col.id}
                        className={`group bg-white rounded-2xl border overflow-hidden flex flex-col transition-all duration-200 ${
                          isSelected
                            ? 'border-[#1B4D3E] ring-2 ring-[#1B4D3E]/15 shadow-md'
                            : 'border-stone-200/90 hover:border-stone-300 hover:shadow-sm'
                        }`}
                      >
                        {/* Hero Image Banner (aspect-[16/10] with graceful editorial fallback) */}
                        <div className="relative w-full aspect-[16/10] overflow-hidden bg-[#F1F5F2]">
                          {col.heroImageUrl ? (
                            <img
                              src={col.heroImageUrl}
                              alt={col.name}
                              loading="lazy"
                              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                            />
                          ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#EEF4F1] via-[#F6F5F0] to-[#E6EFEA] p-6 text-center">
                              <div className="w-12 h-12 rounded-full border border-[#1B4D3E]/25 bg-white/80 flex items-center justify-center font-serif text-base font-bold text-[#1B4D3E] mb-2">
                                {monogram}
                              </div>
                              <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#1B4D3E]/70">
                                {col.sessionType || studio.companyName}
                              </span>
                            </div>
                          )}

                          {col.duration && (
                            <span className="absolute top-3 left-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/92 backdrop-blur-xs text-[11px] font-bold text-stone-800 shadow-2xs">
                              <Clock size={11} className="text-[#1B4D3E]" /> {col.duration}
                            </span>
                          )}

                          {isSelected && (
                            <span className="absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#1B4D3E] text-white text-[11px] font-bold shadow-xs">
                              <Check size={12} /> Selected
                            </span>
                          )}
                        </div>

                        {/* Card Content */}
                        <div className="p-6 flex flex-col flex-1 justify-between gap-5">
                          <div>
                            <div className="flex items-start justify-between gap-3 mb-2">
                              <h3 className="font-serif text-xl font-bold text-stone-900 m-0 leading-snug">
                                {col.name}
                              </h3>
                              <div className="text-right shrink-0">
                                <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                                  Starting at
                                </div>
                                <div className="text-lg font-extrabold text-[#1B4D3E] tabular-nums">
                                  {displayPrice}
                                </div>
                              </div>
                            </div>

                            {col.description && (
                              <p className="text-xs sm:text-sm text-stone-500 leading-relaxed mb-4 mt-1">
                                {col.description}
                              </p>
                            )}

                            {col.inclusions.length > 0 && (
                              <ul className="list-none p-0 m-0 space-y-2 pt-3 border-t border-stone-100">
                                {col.inclusions.map((inc, idx) => (
                                  <li
                                    key={idx}
                                    className="flex items-start gap-2 text-xs sm:text-sm text-stone-700 leading-snug"
                                  >
                                    <Check
                                      size={14}
                                      className="text-[#1B4D3E] shrink-0 mt-0.5"
                                    />
                                    <span>{inc}</span>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => handleSelectCollection(col)}
                            className={`w-full py-2.5 px-4 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer border ${
                              isSelected
                                ? 'bg-[#1B4D3E] border-[#1B4D3E] text-white'
                                : 'bg-[#FAF9F6] border-stone-300 text-stone-900 hover:bg-[#1B4D3E] hover:border-[#1B4D3E] hover:text-white'
                            }`}
                          >
                            {isSelected ? 'Selected in Summary ✓' : 'Select Collection'}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            )}

            {/* 2. INTERACTIVE CUSTOM PACKAGE BUILDER */}
            <section
              id="custom-builder"
              className="scroll-mt-24 bg-white rounded-2xl border border-stone-200/90 p-6 sm:p-8 space-y-8 shadow-2xs"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-stone-100">
                <div>
                  <h2 className="font-serif text-2xl sm:text-3xl font-bold text-stone-900 m-0 flex items-center gap-2.5">
                    <Sliders size={22} className="text-[#1B4D3E]" /> Build Your Own Custom Package
                  </h2>
                  <p className="text-sm text-stone-500 mt-1 m-0">
                    Choose custom coverage hours or customize your selected collection with add-ons.
                  </p>
                </div>

                {collections.length > 0 && (
                  <div className="inline-flex p-1 rounded-xl bg-stone-100 border border-stone-200/80 shrink-0 self-start">
                    <button
                      type="button"
                      onClick={() => setMode('collection')}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer border-0 ${
                        mode === 'collection'
                          ? 'bg-white text-stone-900 shadow-2xs'
                          : 'bg-transparent text-stone-500 hover:text-stone-800'
                      }`}
                    >
                      From Collection
                    </button>
                    <button
                      type="button"
                      onClick={() => setMode('custom')}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer border-0 ${
                        mode === 'custom'
                          ? 'bg-white text-stone-900 shadow-2xs'
                          : 'bg-transparent text-stone-500 hover:text-stone-800'
                      }`}
                    >
                      Custom Hours
                    </button>
                  </div>
                )}
              </div>

              {/* Base Coverage Duration Selector */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-stone-600">
                    1. Base Coverage Duration
                  </label>
                  {mode === 'collection' && selectedCollection && (
                    <span className="text-xs text-[#1B4D3E] font-semibold">
                      Using {selectedCollection.name} (click any hour tier to switch to custom)
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  {DEFAULT_COVERAGE_TIERS.map((tier) => {
                    const active = mode === 'custom' && selectedHours === tier.hours;
                    const priceText = formatPackagePrice(
                      convertUsdAmount(tier.priceUsd, currency, rates),
                      currency,
                      { showCode: false }
                    );

                    return (
                      <button
                        key={tier.hours}
                        type="button"
                        onClick={() => {
                          setSelectedHours(tier.hours);
                          setMode('custom');
                        }}
                        className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                          active
                            ? 'bg-[#1B4D3E] border-[#1B4D3E] text-white shadow-xs'
                            : 'bg-[#FAF9F6] border-stone-200 text-stone-800 hover:border-[#1B4D3E]/50'
                        }`}
                      >
                        <div className="text-sm font-extrabold">{tier.label}</div>
                        <div
                          className={`text-xs font-bold mt-1 tabular-nums ${
                            active ? 'text-emerald-100' : 'text-[#1B4D3E]'
                          }`}
                        >
                          {priceText}
                        </div>
                        <div
                          className={`text-[10.5px] mt-1 leading-tight ${
                            active ? 'text-white/75' : 'text-stone-500'
                          }`}
                        >
                          {tier.subtitle}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Add-Ons & Enhancements Grid */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-stone-600">
                    2. Add-Ons &amp; Enhancements
                  </label>
                  {selectedAddonIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedAddonIds([])}
                      className="text-xs font-semibold text-stone-500 hover:text-stone-900 bg-transparent border-0 cursor-pointer underline"
                    >
                      Clear {selectedAddonIds.length} add-on{selectedAddonIds.length === 1 ? '' : 's'}
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {addons.map((addon) => {
                    const enabled = selectedAddonIds.includes(addon.id);
                    const deltaLabel = formatPackagePrice(
                      convertUsdAmount(addon.priceUsd, currency, rates),
                      currency,
                      { showCode: false }
                    );

                    return (
                      <button
                        key={addon.id}
                        type="button"
                        onClick={() => toggleAddon(addon.id)}
                        aria-pressed={enabled}
                        className={`p-4 rounded-xl border text-left transition-all cursor-pointer flex items-start justify-between gap-3 ${
                          enabled
                            ? 'bg-[#F2F7F4] border-[#1B4D3E] ring-1 ring-[#1B4D3E]/20'
                            : 'bg-white border-stone-200 hover:border-stone-300'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-stone-900">
                              {addon.name}
                            </span>
                          </div>
                          {addon.description && (
                            <p className="text-xs text-stone-500 mt-1 mb-0 leading-relaxed">
                              {addon.description}
                            </p>
                          )}
                          <div className="text-xs font-extrabold text-[#1B4D3E] mt-2 tabular-nums">
                            +{deltaLabel} {currency !== 'USD' ? currency : ''}
                          </div>
                        </div>

                        <div
                          className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 border transition-colors ${
                            enabled
                              ? 'bg-[#1B4D3E] border-[#1B4D3E] text-white'
                              : 'bg-white border-stone-300 text-transparent'
                          }`}
                        >
                          <Check size={13} />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Optional Client Details for Personalized PDF Quote */}
              <div className="pt-6 border-t border-stone-100 space-y-3">
                <label className="text-xs font-bold uppercase tracking-wider text-stone-600 block">
                  3. Personalize Your PDF Quote (Optional)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="relative">
                    <User
                      size={15}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400 pointer-events-none"
                    />
                    <input
                      type="text"
                      value={clientName}
                      onChange={(e) => setClientName(e.target.value)}
                      placeholder="Your Name / Couple Name"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-stone-200 bg-[#FAF9F6] text-sm text-stone-900 focus:outline-none focus:border-[#1B4D3E]"
                    />
                  </div>
                  <div className="relative">
                    <Calendar
                      size={15}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400 pointer-events-none"
                    />
                    <input
                      type="date"
                      value={eventDate}
                      onChange={(e) => setEventDate(e.target.value)}
                      aria-label="Event Date"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-stone-200 bg-[#FAF9F6] text-sm text-stone-900 focus:outline-none focus:border-[#1B4D3E]"
                    />
                  </div>
                </div>
              </div>
            </section>
          </div>

          {/* RIGHT COLUMN: STICKY LIVE PRICING SUMMARY SIDEBAR (4 cols) */}
          <aside className="lg:col-span-4 lg:sticky lg:top-24">
            <div className="bg-white rounded-2xl border border-stone-200/90 shadow-sm overflow-hidden">
              <div className="px-6 py-5 bg-[#F4F7F5] border-b border-stone-200/70">
                <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#1B4D3E]">
                  Live Package Summary
                </div>
                <h3 className="font-serif text-xl font-bold text-stone-900 mt-1 mb-0">
                  Your Custom Estimate
                </h3>
              </div>

              <div className="p-6 space-y-5">
                {/* Line Items */}
                <div className="space-y-3">
                  {quote.lineItems.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-start justify-between gap-3 text-sm"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-stone-900 leading-snug flex items-center gap-1.5">
                          <span className="truncate">{item.label}</span>
                          {item.kind === 'addon' && (
                            <button
                              type="button"
                              onClick={() => toggleAddon(item.id)}
                              aria-label={`Remove ${item.label}`}
                              className="text-stone-400 hover:text-stone-700 bg-transparent border-0 p-0 cursor-pointer shrink-0"
                            >
                              <X size={13} />
                            </button>
                          )}
                        </div>
                        {item.detail && item.kind === 'base' && (
                          <div className="text-xs text-stone-500 mt-0.5">{item.detail}</div>
                        )}
                      </div>
                      <span className="font-bold text-stone-900 tabular-nums shrink-0">
                        {formatPackagePrice(item.amountConverted, currency, {
                          showCode: false,
                        })}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Totals */}
                <div className="pt-4 border-t border-stone-200 space-y-2 text-sm">
                  <div className="flex justify-between text-stone-600">
                    <span>Subtotal</span>
                    <span className="tabular-nums font-semibold">
                      {formatPackagePrice(quote.subtotalConverted, currency, { decimals: 2 })}
                    </span>
                  </div>

                  {quote.retainerPct > 0 && (
                    <>
                      <div className="flex justify-between text-[#1B4D3E] font-semibold">
                        <span>Retainer to Book ({quote.retainerPct}%)</span>
                        <span className="tabular-nums">
                          {formatPackagePrice(quote.retainerConverted, currency, { decimals: 2 })}
                        </span>
                      </div>
                      <div className="flex justify-between text-xs text-stone-500">
                        <span>Remaining Balance</span>
                        <span className="tabular-nums">
                          {formatPackagePrice(quote.balanceConverted, currency, { decimals: 2 })}
                        </span>
                      </div>
                    </>
                  )}

                  <div className="pt-3 mt-2 border-t border-stone-200 flex items-baseline justify-between gap-2">
                    <span className="text-sm font-bold text-stone-900">Estimated Total</span>
                    <div className="text-right">
                      <div className="text-2xl font-extrabold text-[#1B4D3E] tabular-nums">
                        {formatPackagePrice(quote.totalConverted, currency, {
                          decimals: 2,
                          showCode: true,
                        })}
                      </div>
                      {currency !== 'USD' && (
                        <div className="text-[11px] text-stone-400 tabular-nums">
                          ${quote.totalUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD base
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Primary & Secondary CTAs */}
                <div className="space-y-2.5 pt-1">
                  <button
                    type="button"
                    disabled={exportingPdf}
                    onClick={handleExportPdf}
                    className="w-full py-3.5 px-4 rounded-xl bg-[#1B4D3E] hover:bg-[#143B2F] text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer border-0 disabled:opacity-65 shadow-xs"
                  >
                    {exportingPdf ? (
                      <>
                        <Loader2 size={16} className="animate-spin" /> Generating PDF...
                      </>
                    ) : (
                      <>
                        <Download size={16} /> Save as PDF with Logo
                      </>
                    )}
                  </button>

                  <Link
                    href={continueUrl}
                    className="w-full py-3 px-4 rounded-xl bg-[#FAF9F6] hover:bg-stone-100 border border-stone-300 text-stone-900 text-sm font-bold flex items-center justify-center gap-2 transition-colors no-underline"
                  >
                    Secure Your Date &amp; Continue <ArrowRight size={15} />
                  </Link>
                </div>

                <p className="text-[11px] text-stone-400 text-center m-0 leading-relaxed">
                  Pricing valid for 30 days. Questions?{' '}
                  <a href={contactHref} className="text-[#1B4D3E] font-semibold underline">
                    Contact {studio.companyName}
                  </a>
                </p>
              </div>
            </div>
          </aside>
        </div>
      </main>

      {/* Studio Footer */}
      <footer className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-16 pt-8 border-t border-stone-200/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-stone-500">
        <div className="font-semibold text-stone-700">{studio.companyName}</div>
        <div className="flex flex-wrap items-center gap-4">
          {studio.contactEmail && (
            <a href={`mailto:${studio.contactEmail}`} className="inline-flex items-center gap-1 text-stone-500 hover:text-[#1B4D3E] no-underline">
              <Mail size={12} /> {studio.contactEmail}
            </a>
          )}
          {studio.phone && <span>{studio.phone}</span>}
        </div>
      </footer>

      {/* Mobile Sticky Bottom Bar */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/96 backdrop-blur-md border-t border-stone-200 px-4 py-3 shadow-[0_-4px_20px_rgba(0,0,0,0.06)]">
        <div className="max-w-xl mx-auto flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
              Estimated Total
            </div>
            <div className="text-lg font-extrabold text-[#1B4D3E] tabular-nums truncate">
              {formatPackagePrice(quote.totalConverted, currency, {
                decimals: 2,
                showCode: currency !== 'USD',
              })}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={exportingPdf}
              onClick={handleExportPdf}
              className="px-3.5 py-2.5 rounded-xl bg-[#1B4D3E] text-white text-xs font-bold flex items-center gap-1.5 border-0 cursor-pointer disabled:opacity-65"
            >
              {exportingPdf ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
              {exportingPdf ? 'Generating…' : 'Save PDF'}
            </button>
            <Link
              href={continueUrl}
              className="px-3.5 py-2.5 rounded-xl bg-stone-900 text-white text-xs font-bold flex items-center gap-1 no-underline"
            >
              Continue <ArrowRight size={13} />
            </Link>
          </div>
        </div>
      </div>

      {/* Toast */}
      {pdfToast && (
        <div className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 bg-stone-900 text-white px-4 py-2.5 rounded-full shadow-lg text-xs font-semibold flex items-center gap-2">
          <Check size={14} className="text-emerald-400" />
          <span>{pdfToast}</span>
        </div>
      )}
    </div>
  );
}
