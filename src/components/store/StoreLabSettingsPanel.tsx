"use client";

import React, { useEffect, useState } from "react";
import { Check, Loader2, Percent, Plus, Sparkles, Tag, Trash2, Truck } from "lucide-react";

interface StoreCoupon {
  code: string;
  type: "percent" | "fixed";
  value: number;
  active: boolean;
}

interface SaleBannerConfig {
  enabled: boolean;
  headline: string;
  discountPct: number;
  couponCode: string;
  expiresAt: string;
}

export default function StoreLabSettingsPanel({
  onToast,
}: {
  onToast: (msg: string) => void;
}) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [prodigiApiKey, setProdigiApiKey] = useState("");
  const [hasProdigiApiKey, setHasProdigiApiKey] = useState(false);
  const [prodigiEnv, setProdigiEnv] = useState<"sandbox" | "live">("sandbox");
  const [prodigiAutoFulfill, setProdigiAutoFulfill] = useState(false);

  const [coupons, setCoupons] = useState<StoreCoupon[]>([]);
  const [newCode, setNewCode] = useState("");
  const [newType, setNewType] = useState<"percent" | "fixed">("percent");
  const [newValue, setNewValue] = useState("15");

  const [saleBanner, setSaleBanner] = useState<SaleBannerConfig>({
    enabled: false,
    headline: "Early-Bird Print Sale — Save on Prints & Wall Art",
    discountPct: 20,
    couponCode: "EARLY20",
    expiresAt: "",
  });

  useEffect(() => {
    fetch("/api/store/settings")
      .then((r) => r.json())
      .then((res) => {
        if (res.success && res.settings) {
          setHasProdigiApiKey(Boolean(res.settings.hasProdigiApiKey));
          setProdigiEnv(res.settings.prodigiEnv === "live" ? "live" : "sandbox");
          setProdigiAutoFulfill(Boolean(res.settings.prodigiAutoFulfill));
          setCoupons(Array.isArray(res.settings.storeCoupons) ? res.settings.storeCoupons : []);
          if (res.settings.saleBanner) {
            setSaleBanner(res.settings.saleBanner);
          }
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/store/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(prodigiApiKey.trim() ? { prodigiApiKey: prodigiApiKey.trim() } : {}),
          prodigiEnv,
          prodigiAutoFulfill,
          storeCoupons: coupons,
          saleBanner,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        onToast(json.error || "Could not save store settings.");
        return;
      }
      if (prodigiApiKey.trim()) {
        setHasProdigiApiKey(true);
        setProdigiApiKey("");
      }
      onToast("Lab & promo settings saved");
    } catch {
      onToast("Error saving settings");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="crm-card p-8 text-center text-sm text-slate-400">
        Loading lab &amp; promotional settings...
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* Prodigi Automated Print Lab */}
      <div className="crm-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center">
              <Truck size={18} />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900 m-0">
                Automated Print Lab (Prodigi Global Fulfillment)
              </h2>
              <p className="text-xs text-slate-500 m-0 mt-0.5">
                Ship museum prints, canvases, framed wall art &amp; albums worldwide directly after checkout.
              </p>
            </div>
          </div>

          <span
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
              hasProdigiApiKey
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                : "bg-slate-100 text-slate-500"
            }`}
          >
            {hasProdigiApiKey ? "API Key Connected" : "Not Connected"}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
              Prodigi X-API-Key
            </label>
            <input
              type="password"
              value={prodigiApiKey}
              onChange={(e) => setProdigiApiKey(e.target.value)}
              placeholder={hasProdigiApiKey ? "Saved — enter new key to replace" : "Paste your Prodigi API key"}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
              Lab Environment
            </label>
            <select
              value={prodigiEnv}
              onChange={(e) => setProdigiEnv(e.target.value === "live" ? "live" : "sandbox")}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white focus:border-teal-600 focus:outline-none"
            >
              <option value="sandbox">Sandbox (Testing — Zero Lab Charges)</option>
              <option value="live">Live Production (Real Orders &amp; Shipping)</option>
            </select>
          </div>
        </div>

        <label className="flex items-center gap-2.5 text-sm font-medium text-slate-700 cursor-pointer pt-1">
          <input
            type="checkbox"
            checked={prodigiAutoFulfill}
            onChange={(e) => setProdigiAutoFulfill(e.target.checked)}
          />
          Automatically submit paid Print Store orders to Prodigi Lab when Stripe checkout succeeds
        </label>
      </div>

      {/* Early-Bird Sale Countdown Banner */}
      <div className="crm-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
              <Sparkles size={18} />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900 m-0">
                Early-Bird Sale Countdown Banner
              </h2>
              <p className="text-xs text-slate-500 m-0 mt-0.5">
                Display a high-converting promo banner with countdown timer at the top of client galleries and Print Stores.
              </p>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={saleBanner.enabled}
              onChange={(e) =>
                setSaleBanner((p) => ({ ...p, enabled: e.target.checked }))
              }
            />
            Enable Banner
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
              Banner Headline
            </label>
            <input
              type="text"
              value={saleBanner.headline}
              onChange={(e) =>
                setSaleBanner((p) => ({ ...p, headline: e.target.value }))
              }
              placeholder="Early-Bird Print Sale — 20% Off Heirloom Prints & Wall Art"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
              Discount % &amp; Coupon Code
            </label>
            <div className="grid grid-cols-2 gap-2">
              <div className="relative">
                <input
                  type="number"
                  min="1"
                  max="90"
                  value={saleBanner.discountPct}
                  onChange={(e) =>
                    setSaleBanner((p) => ({ ...p, discountPct: Number(e.target.value) || 0 }))
                  }
                  className="w-full px-3 py-2.5 pr-8 rounded-lg border border-slate-300 text-sm"
                />
                <Percent size={13} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
              </div>
              <input
                type="text"
                value={saleBanner.couponCode}
                onChange={(e) =>
                  setSaleBanner((p) => ({ ...p, couponCode: e.target.value.toUpperCase() }))
                }
                placeholder="EARLY20"
                className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm uppercase font-semibold"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
              Sale Expiration Date (Optional Countdown)
            </label>
            <input
              type="date"
              value={saleBanner.expiresAt ? saleBanner.expiresAt.split("T")[0] : ""}
              onChange={(e) =>
                setSaleBanner((p) => ({ ...p, expiresAt: e.target.value }))
              }
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
            />
          </div>
        </div>
      </div>

      {/* Store Discount Coupons */}
      <div className="crm-card p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Tag size={17} className="text-teal-700" />
          <h2 className="text-base font-extrabold text-slate-900 m-0">
            Print Store Coupon Codes
          </h2>
        </div>

        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            placeholder="Code (e.g. FAMILY15)"
            value={newCode}
            onChange={(e) => setNewCode(e.target.value.toUpperCase())}
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm uppercase w-44"
          />
          <select
            value={newType}
            onChange={(e) => setNewType(e.target.value === "fixed" ? "fixed" : "percent")}
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
          >
            <option value="percent">% Discount</option>
            <option value="fixed">$ Fixed Off</option>
          </select>
          <input
            type="number"
            min="1"
            value={newValue}
            onChange={(e) => setNewValue(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm w-24"
          />
          <button
            type="button"
            onClick={() => {
              const clean = newCode.trim().toUpperCase();
              const val = Number(newValue) || 0;
              if (!clean || val <= 0) return;
              setCoupons((prev) => [
                ...prev.filter((c) => c.code !== clean),
                { code: clean, type: newType, value: val, active: true },
              ]);
              setNewCode("");
            }}
            className="btn btn-outline !py-2 !px-3.5 text-xs inline-flex items-center gap-1"
          >
            <Plus size={14} /> Add Coupon
          </button>
        </div>

        {coupons.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {coupons.map((c) => (
              <span
                key={c.code}
                className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-50 border border-teal-200 text-teal-800 text-xs font-bold"
              >
                {c.code} · {c.type === "percent" ? `${c.value}% off` : `$${c.value} off`}
                <button
                  type="button"
                  onClick={() => setCoupons((prev) => prev.filter((x) => x.code !== c.code))}
                  className="text-red-600 hover:text-red-700 bg-transparent border-0 p-0 cursor-pointer"
                  aria-label={`Delete ${c.code}`}
                >
                  <Trash2 size={12} />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
        >
          {saving ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
          {saving ? "Saving..." : "Save Lab & Promo Settings"}
        </button>
      </div>
    </form>
  );
}
