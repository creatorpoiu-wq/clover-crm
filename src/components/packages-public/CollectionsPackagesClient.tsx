'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  Download,
  ArrowRight,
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
  getCollectionFallbackImage,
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
  const retainerPct = data?.retainerPct ?? 50;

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
    [
      data?.studio?.userId,
      data?.studio?.businessSlug,
      quote,
      selectedCollectionId,
      selectedHours,
      selectedAddonIds,
      clientName,
      eventDate,
    ]
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3 text-[#1B4D3E]">
          <Loader2 size={24} className="animate-spin" />
          <p className="text-xs uppercase tracking-[0.18em] text-stone-500">
            Loading investment guide
          </p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-stone-200 p-8 text-center">
          <h1 className="font-serif text-2xl font-normal text-stone-900 mb-2">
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
  const studioEmail = studio.contactEmail || 'thecrmarx@gmail.com';
  const studioPhone = studio.phone || '1-876-797-3117';
  const contactHref = `mailto:${studioEmail}?subject=${encodeURIComponent(
    `Package Inquiry — ${studio.companyName}`
  )}`;

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-stone-900 overflow-x-clip pb-28 lg:pb-20">
      {/* Minimal Editorial Top Nav */}
      <header className="sticky top-0 z-30 bg-[#FAF9F6]/95 backdrop-blur-sm border-b border-stone-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 h-16 sm:h-20 flex items-center justify-between gap-4">
          <a href="#collections" className="flex items-center gap-3 min-w-0 no-underline">
            {studio.logoUrl ? (
              <img
                src={studio.logoUrl}
                alt={studio.companyName}
                className="h-8 sm:h-9 w-auto max-w-[150px] object-contain"
              />
            ) : null}
            <span className="font-serif text-lg sm:text-xl font-medium tracking-tight text-stone-900 truncate">
              {studio.companyName}
            </span>
          </a>

          <nav className="hidden md:flex items-center gap-7 text-[13px] font-medium text-stone-600">
            <a
              href="#collections"
              className="hover:text-stone-950 transition-colors no-underline text-stone-600"
            >
              Packages
            </a>
            <a
              href="#custom-builder"
              className="hover:text-stone-950 transition-colors no-underline text-stone-600"
            >
              Custom Builder
            </a>
            <a
              href={contactHref}
              className="hover:text-stone-950 transition-colors no-underline text-stone-600"
            >
              Contact Studio
            </a>
            <Link
              href={continueUrl}
              className="px-4 py-2 bg-[#1B4D3E] hover:bg-[#143B2F] text-white text-xs font-semibold tracking-wide transition-colors no-underline rounded-md"
            >
              Book Consultation
            </Link>
          </nav>

          <Link
            href={continueUrl}
            className="md:hidden px-3.5 py-2 bg-[#1B4D3E] text-white text-xs font-semibold rounded-md no-underline shrink-0"
          >
            Book
          </Link>
        </div>
      </header>

      {/* Left-Aligned Editorial Header + Right-Aligned Currency Tabs */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 pt-12 sm:pt-16 pb-8 sm:pb-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-stone-200/90">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-stone-500 m-0 mb-3">
              Investment
            </p>
            <h1 className="font-serif text-3xl sm:text-5xl font-normal tracking-tight text-stone-900 leading-[1.12] m-0">
              Collections &amp; Custom Packages
            </h1>
            <p className="text-sm sm:text-base text-stone-600 mt-3.5 leading-relaxed m-0 max-w-xl">
              Review our wedding and portrait packages below, or build a custom coverage estimate with optional add-ons and save it as a PDF.
            </p>
          </div>

          {/* Understated Hairline-Bordered Currency Tabs (with flags intact) */}
          <div className="flex flex-col items-start md:items-end gap-1.5 shrink-0">
            <div
              role="group"
              aria-label="Select currency"
              className="inline-flex items-center border border-stone-200 bg-white divide-x divide-stone-200"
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
                    className={`relative px-3 py-2 text-xs font-medium tracking-wide transition-colors cursor-pointer bg-transparent border-0 flex items-center gap-1.5 ${
                      active
                        ? 'text-stone-950 font-semibold'
                        : 'text-stone-500 hover:text-stone-800'
                    }`}
                  >
                    <span aria-hidden="true">{meta.flag}</span>
                    <span>{meta.code}</span>
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute bottom-0 inset-x-0 h-[2px] bg-[#1B4D3E]"
                      />
                    )}
                  </button>
                );
              })}
            </div>
            {currency !== 'USD' && (
              <span className="text-[11px] text-stone-500 tabular-nums">
                1 USD = {quote.fxRate.toFixed(currency === 'JMD' ? 2 : 4)} {currency}
                {currency !== 'JMD' && data.currency?.source ? ` · ${data.currency.source}` : ''}
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Main Two-Column Lookbook + Slim Sticky Estimate Sidebar */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* LEFT COLUMN (8 cols) */}
          <div className="lg:col-span-8 space-y-16 min-w-0">
            {/* 1. CURATED COLLECTIONS */}
            {collections.length > 0 && (
              <section id="collections" className="scroll-mt-24 space-y-6">
                {/* Clean Underline Filter Tabs */}
                {categories.length > 0 && (
                  <div className="flex items-center gap-6 border-b border-stone-200 overflow-x-auto">
                    {categories.map((cat) => {
                      const active = activeCategory === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setActiveCategory(cat)}
                          className={`pb-3 text-sm font-medium transition-colors cursor-pointer bg-transparent border-0 border-b-2 -mb-px whitespace-nowrap ${
                            active
                              ? 'border-[#1B4D3E] text-stone-950 font-semibold'
                              : 'border-transparent text-stone-500 hover:text-stone-800'
                          }`}
                        >
                          {cat}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* 2-Column Photo-Led Collection Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-7">
                  {filteredCollections.map((col, idx) => {
                    const isSelected = mode === 'collection' && selectedCollectionId === col.id;
                    const displayPrice = formatPackagePrice(
                      convertUsdAmount(col.priceUsd, currency, rates),
                      currency
                    );
                    const imageSrc =
                      col.heroImageUrl || getCollectionFallbackImage(col.name, idx);
                    const metaLine = [col.sessionType, col.duration].filter(Boolean).join(' · ');

                    return (
                      <article
                        key={col.id}
                        className={`group bg-white border flex flex-col transition-colors ${
                          isSelected
                            ? 'border-[#1B4D3E] ring-1 ring-[#1B4D3E]'
                            : 'border-stone-200 hover:border-stone-300'
                        }`}
                      >
                        {/* Full-Bleed Editorial Image Slot (zero floating pill overlays) */}
                        <div className="w-full aspect-[16/10] overflow-hidden bg-stone-100">
                          <img
                            src={imageSrc}
                            alt={col.name}
                            loading="lazy"
                            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.02]"
                          />
                        </div>

                        {/* Editorial Card Body */}
                        <div className="p-6 flex flex-col flex-1 justify-between gap-6">
                          <div>
                            {metaLine && (
                              <div className="text-[11px] font-medium uppercase tracking-[0.16em] text-stone-500 mb-1.5">
                                {metaLine}
                              </div>
                            )}

                            <div className="flex items-baseline justify-between gap-3">
                              <h2 className="font-serif text-2xl font-normal text-stone-900 m-0">
                                {col.name}
                              </h2>
                              <div className="text-lg font-semibold text-stone-900 tabular-nums shrink-0">
                                {displayPrice}
                              </div>
                            </div>

                            {col.description && (
                              <p className="text-[13.5px] text-stone-600 leading-relaxed mt-3 mb-0">
                                {col.description}
                              </p>
                            )}

                            {col.inclusions.length > 0 && (
                              <ul className="list-none p-0 m-0 mt-5 pt-4 border-t border-stone-100 space-y-2">
                                {col.inclusions.map((inc, i) => (
                                  <li
                                    key={i}
                                    className="flex items-start gap-2.5 text-[13px] text-stone-700 leading-snug"
                                  >
                                    <span
                                      aria-hidden="true"
                                      className="w-1 h-1 rounded-full bg-stone-400 mt-2 shrink-0"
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
                            className={`w-full py-2.5 px-4 text-xs font-semibold uppercase tracking-[0.12em] transition-colors cursor-pointer rounded-md border ${
                              isSelected
                                ? 'bg-[#1B4D3E] border-[#1B4D3E] text-white'
                                : 'bg-white border-stone-300 text-stone-900 hover:border-[#1B4D3E] hover:text-[#1B4D3E]'
                            }`}
                          >
                            {isSelected ? 'Selected' : 'Select Collection'}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            )}

            {/* 2. RULED CHECKLIST CUSTOM BUILDER */}
            <section id="custom-builder" className="scroll-mt-24 space-y-12">
              {/* Coverage Hours */}
              <div className="bg-white border border-stone-200 p-6 sm:p-8">
                <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 pb-5 border-b border-stone-200">
                  <div>
                    <h2 className="font-serif text-2xl font-normal text-stone-900 m-0">
                      Coverage Hours
                    </h2>
                    <p className="text-xs text-stone-500 mt-1 m-0">
                      {mode === 'collection' && selectedCollection
                        ? `Currently pricing from ${selectedCollection.name}. Choose an hour tier below to switch to custom coverage.`
                        : 'Select the number of hours you need for your event timeline.'}
                    </p>
                  </div>
                  {collections.length > 0 && mode === 'custom' && selectedCollection && (
                    <button
                      type="button"
                      onClick={() => setMode('collection')}
                      className="text-xs font-medium text-[#1B4D3E] underline bg-transparent border-0 p-0 cursor-pointer shrink-0"
                    >
                      Back to {selectedCollection.name}
                    </button>
                  )}
                </div>

                <div className="divide-y divide-stone-200">
                  {DEFAULT_COVERAGE_TIERS.map((tier) => {
                    const active = mode === 'custom' && selectedHours === tier.hours;
                    const priceText = formatPackagePrice(
                      convertUsdAmount(tier.priceUsd, currency, rates),
                      currency,
                      { showCode: currency !== 'USD' }
                    );

                    return (
                      <button
                        key={tier.hours}
                        type="button"
                        onClick={() => {
                          setSelectedHours(tier.hours);
                          setMode('custom');
                        }}
                        className={`w-full py-4 px-2 flex items-center justify-between gap-4 text-left transition-colors cursor-pointer bg-transparent border-0 ${
                          active ? 'bg-[#F5F8F6]' : 'hover:bg-stone-50/70'
                        }`}
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <span
                            className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                              active ? 'border-[#1B4D3E]' : 'border-stone-300'
                            }`}
                          >
                            {active && (
                              <span className="w-2 h-2 rounded-full bg-[#1B4D3E]" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-stone-900">
                              {tier.label}
                            </div>
                            <div className="text-xs text-stone-500 mt-0.5">
                              {tier.subtitle}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`text-sm tabular-nums shrink-0 ${
                            active ? 'font-bold text-[#1B4D3E]' : 'font-medium text-stone-800'
                          }`}
                        >
                          {priceText}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Optional Add-Ons (Ruled Checklist) */}
              <div className="bg-white border border-stone-200 p-6 sm:p-8">
                <div className="flex items-baseline justify-between gap-3 pb-5 border-b border-stone-200">
                  <div>
                    <h2 className="font-serif text-2xl font-normal text-stone-900 m-0">
                      Optional Add-Ons
                    </h2>
                    <p className="text-xs text-stone-500 mt-1 m-0">
                      Add extra coverage, prints, or faster turnaround to any collection or custom tier.
                    </p>
                  </div>
                  {selectedAddonIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedAddonIds([])}
                      className="text-xs font-medium text-stone-500 hover:text-stone-900 underline bg-transparent border-0 p-0 cursor-pointer shrink-0"
                    >
                      Clear ({selectedAddonIds.length})
                    </button>
                  )}
                </div>

                <div className="divide-y divide-stone-200">
                  {addons.map((addon) => {
                    const checked = selectedAddonIds.includes(addon.id);
                    const deltaLabel = formatPackagePrice(
                      convertUsdAmount(addon.priceUsd, currency, rates),
                      currency,
                      { showCode: currency !== 'USD' }
                    );

                    return (
                      <button
                        key={addon.id}
                        type="button"
                        onClick={() => toggleAddon(addon.id)}
                        aria-pressed={checked}
                        className={`w-full py-4 px-2 flex items-start justify-between gap-4 text-left transition-colors cursor-pointer bg-transparent border-0 ${
                          checked ? 'bg-[#F5F8F6]' : 'hover:bg-stone-50/70'
                        }`}
                      >
                        <div className="flex items-start gap-3.5 min-w-0">
                          <span
                            className={`w-4 h-4 mt-0.5 rounded-[3px] border flex items-center justify-center shrink-0 transition-colors ${
                              checked
                                ? 'bg-[#1B4D3E] border-[#1B4D3E] text-white'
                                : 'bg-white border-stone-300 text-transparent'
                            }`}
                          >
                            <Check size={11} strokeWidth={3} />
                          </span>
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-stone-900">
                              {addon.name}
                            </div>
                            {addon.description && (
                              <p className="text-xs text-stone-500 mt-0.5 mb-0 leading-relaxed">
                                {addon.description}
                              </p>
                            )}
                          </div>
                        </div>

                        <span
                          className={`text-sm tabular-nums shrink-0 ${
                            checked ? 'font-bold text-[#1B4D3E]' : 'font-medium text-stone-700'
                          }`}
                        >
                          +{deltaLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Add Your Details for the PDF */}
              <div className="bg-white border border-stone-200 p-6 sm:p-8">
                <div className="pb-5 border-b border-stone-200 mb-6">
                  <h2 className="font-serif text-2xl font-normal text-stone-900 m-0">
                    Add Your Details for the PDF
                  </h2>
                  <p className="text-xs text-stone-500 mt-1 m-0">
                    Optional — include your name and event date on the downloaded estimate.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label
                      htmlFor="quote-client-name"
                      className="block text-xs font-medium uppercase tracking-[0.14em] text-stone-500 mb-2"
                    >
                      Your Name
                    </label>
                    <input
                      id="quote-client-name"
                      type="text"
                      value={clientName}
                      onChange={(e) => setClientName(e.target.value)}
                      placeholder="e.g. Jordan & Maya"
                      className="w-full px-3.5 py-2.5 border border-stone-200 bg-[#FAF9F6] text-sm text-stone-900 rounded-md focus:outline-none focus:border-[#1B4D3E]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="quote-event-date"
                      className="block text-xs font-medium uppercase tracking-[0.14em] text-stone-500 mb-2"
                    >
                      Event Date
                    </label>
                    <input
                      id="quote-event-date"
                      type="date"
                      value={eventDate}
                      onChange={(e) => setEventDate(e.target.value)}
                      className="w-full px-3.5 py-2.5 border border-stone-200 bg-[#FAF9F6] text-sm text-stone-900 rounded-md focus:outline-none focus:border-[#1B4D3E]"
                    />
                  </div>
                </div>
              </div>
            </section>
          </div>

          {/* RIGHT COLUMN: SLIM BORDER-ONLY STICKY ESTIMATE SIDEBAR (4 cols) */}
          <aside className="lg:col-span-4 lg:sticky lg:top-24 min-w-0">
            <div className="bg-white border border-stone-200 p-6 sm:p-7 space-y-6">
              <div className="pb-4 border-b border-stone-200 flex items-baseline justify-between gap-2">
                <h2 className="font-serif text-2xl font-normal text-stone-900 m-0">
                  Your Estimate
                </h2>
                <span className="text-xs font-medium text-stone-500 uppercase tracking-wider">
                  {currency}
                </span>
              </div>

              {/* Line Items */}
              <div className="space-y-3.5">
                {quote.lineItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-start justify-between gap-3 text-sm"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-stone-900 leading-snug flex items-center gap-1.5">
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
                    <span className="font-medium text-stone-900 tabular-nums shrink-0">
                      {formatPackagePrice(item.amountConverted, currency, {
                        showCode: false,
                      })}
                    </span>
                  </div>
                ))}
              </div>

              {/* Totals Breakdown */}
              <div className="pt-4 border-t border-stone-200 space-y-2.5 text-sm">
                <div className="flex justify-between gap-2 text-stone-600">
                  <span>Subtotal</span>
                  <span className="tabular-nums font-medium text-stone-900">
                    {formatPackagePrice(quote.subtotalConverted, currency, { decimals: 2 })}
                  </span>
                </div>

                {quote.retainerPct > 0 && (
                  <>
                    <div className="flex justify-between gap-2 text-[#1B4D3E] font-medium">
                      <span>{quote.retainerPct}% Retainer to Reserve</span>
                      <span className="tabular-nums">
                        {formatPackagePrice(quote.retainerConverted, currency, { decimals: 2 })}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2 text-xs text-stone-500">
                      <span>Remaining Balance</span>
                      <span className="tabular-nums">
                        {formatPackagePrice(quote.balanceConverted, currency, { decimals: 2 })}
                      </span>
                    </div>
                  </>
                )}

                <div className="pt-3.5 mt-2 border-t border-stone-200 flex items-baseline justify-between gap-2">
                  <span className="text-sm font-semibold text-stone-900">Total</span>
                  <div className="text-right min-w-0">
                    <div className="text-xl font-bold text-stone-950 tabular-nums break-words">
                      {formatPackagePrice(quote.totalConverted, currency, {
                        decimals: 2,
                        showCode: true,
                      })}
                    </div>
                    {currency !== 'USD' && (
                      <div className="text-[11px] text-stone-400 tabular-nums mt-0.5">
                        ${quote.totalUsd.toLocaleString('en-US', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}{' '}
                        USD base
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Primary & Secondary Actions */}
              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  disabled={exportingPdf}
                  onClick={handleExportPdf}
                  className="w-full py-3 px-4 rounded-md bg-[#1B4D3E] hover:bg-[#143B2F] text-white text-xs font-semibold uppercase tracking-[0.12em] flex items-center justify-center gap-2 transition-colors cursor-pointer border-0 disabled:opacity-65"
                >
                  {exportingPdf ? (
                    <>
                      <Loader2 size={15} className="animate-spin" /> Generating PDF...
                    </>
                  ) : (
                    <>
                      <Download size={15} /> Download Estimate (PDF)
                    </>
                  )}
                </button>

                <Link
                  href={continueUrl}
                  className="w-full py-3 px-4 rounded-md bg-white hover:bg-stone-50 border border-stone-300 text-stone-900 text-xs font-semibold uppercase tracking-[0.12em] flex items-center justify-center gap-2 transition-colors no-underline"
                >
                  Check Availability &amp; Inquire <ArrowRight size={14} />
                </Link>
              </div>

              <p className="text-[11px] text-stone-400 text-center m-0 leading-relaxed">
                Pricing valid for 30 days. Questions?{' '}
                <a href={contactHref} className="text-stone-700 underline">
                  {studioEmail}
                </a>
              </p>
            </div>
          </aside>
        </div>
      </main>

      {/* Editorial Studio Footer */}
      <footer className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 mt-20 pt-8 border-t border-stone-200/90 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-stone-500">
        <div className="font-serif text-sm text-stone-800">{studio.companyName}</div>
        <div className="flex flex-wrap items-center justify-center gap-5">
          <a
            href={`mailto:${studioEmail}`}
            className="text-stone-600 hover:text-stone-950 no-underline"
          >
            {studioEmail}
          </a>
          <a
            href={`tel:${studioPhone.replace(/[^\d+]/g, '')}`}
            className="text-stone-600 hover:text-stone-950 no-underline"
          >
            {studioPhone}
          </a>
        </div>
      </footer>

      {/* Mobile Sticky Bottom Bar */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-stone-200 px-4 py-3">
        <div className="max-w-xl mx-auto flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-stone-500">
              Your Estimate
            </div>
            <div className="text-base font-bold text-stone-950 tabular-nums truncate">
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
              className="px-3.5 py-2.5 rounded-md bg-[#1B4D3E] text-white text-xs font-semibold flex items-center gap-1.5 border-0 cursor-pointer disabled:opacity-65"
            >
              {exportingPdf ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Download size={14} />
              )}
              {exportingPdf ? 'Generating…' : 'PDF'}
            </button>
            <Link
              href={continueUrl}
              className="px-3.5 py-2.5 rounded-md border border-stone-300 bg-white text-stone-900 text-xs font-semibold flex items-center gap-1 no-underline"
            >
              Inquire <ArrowRight size={13} />
            </Link>
          </div>
        </div>
      </div>

      {/* Toast */}
      {pdfToast && (
        <div className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 bg-stone-900 text-white px-4 py-2.5 rounded-md text-xs font-medium flex items-center gap-2">
          <Check size={14} className="text-emerald-400" />
          <span>{pdfToast}</span>
        </div>
      )}
    </div>
  );
}
