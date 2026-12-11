"use client";

import React from "react";
import Link from "next/link";
import {
  Check,
  ChevronRight,
  CreditCard,
  ExternalLink,
  Info,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import {
  PORTRAIT_FUNNEL_DEFAULTS,
  PORTRAIT_PAYMENT_OPTIONS,
  PORTRAIT_PAYMENT_PRESETS,
} from "@/lib/portrait-funnel-defaults";

interface PortraitPaymentEditorProps {
  paymentMethods: string[];
  paymentInstructions: string;
  venmoHandle: string;
  paypalLink: string;
  zelleContact: string;
  liveFunnelHref: string;
  onToggleMethod: (method: string) => void;
  onChangeField: (
    field: "paymentInstructions" | "venmoHandle" | "paypalLink" | "zelleContact",
    value: string
  ) => void;
}

interface DetailFieldConfig {
  methodName: string;
  field: "venmoHandle" | "paypalLink" | "zelleContact";
  label: string;
  placeholder: string;
  helper: string;
  value: string;
}

export default function PortraitPaymentEditor({
  paymentMethods,
  paymentInstructions,
  venmoHandle,
  paypalLink,
  zelleContact,
  liveFunnelHref,
  onToggleMethod,
  onChangeField,
}: PortraitPaymentEditorProps) {
  const detailFields: DetailFieldConfig[] = [
    {
      methodName: "Venmo",
      field: "venmoHandle",
      label: "Venmo Handle",
      placeholder: "@yourhandle",
      helper: "Displayed to clients who choose Venmo at checkout.",
      value: venmoHandle,
    },
    {
      methodName: "PayPal",
      field: "paypalLink",
      label: "PayPal.me Link",
      placeholder: "https://paypal.me/yourhandle",
      helper: "Direct PayPal payment link shown during manual settlement.",
      value: paypalLink,
    },
    {
      methodName: "Zelle",
      field: "zelleContact",
      label: "Zelle Phone / Email",
      placeholder: "payments@yourstudio.com or (555) 123-4567",
      helper: "Phone number or email enrolled with your Zelle account.",
      value: zelleContact,
    },
  ];

  const activeDetailFields = detailFields.filter((f) =>
    paymentMethods.includes(f.methodName)
  );
  const inactiveDetailFields = detailFields.filter(
    (f) => !paymentMethods.includes(f.methodName)
  );

  const otherActiveMethods = paymentMethods.filter(
    (m) => !detailFields.some((f) => f.methodName === m)
  );

  const inactiveWithSavedValuesCount = inactiveDetailFields.filter((f) =>
    Boolean(f.value?.trim())
  ).length;

  const isInstructionsModified =
    (paymentInstructions || "") !== PORTRAIT_FUNNEL_DEFAULTS.paymentInstructions;

  const appendPreset = (snippet: string) => {
    const current = (paymentInstructions || "").trim();
    if (current.includes(snippet)) return;
    const next = current ? `${current}\n\n${snippet}` : snippet;
    onChangeField("paymentInstructions", next);
  };

  return (
    <div className="space-y-6 min-w-0">
      {/* Header + Related Builder Shortcuts */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
        <div className="min-w-0">
          <h2 className="text-base font-bold text-slate-900 m-0">
            Accepted Payment Methods
          </h2>
          <p className="text-xs text-slate-500 mt-1 mb-0">
            Choose which payment options clients can use to submit their
            portrait session retainer on Step 3.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/dashboard/settings"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 bg-white border border-slate-200 no-underline transition-colors"
          >
            <CreditCard size={12} className="text-teal-700" />
            Gateway Settings
            <ExternalLink size={11} />
          </Link>
          <a
            href={liveFunnelHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-teal-700 hover:bg-teal-50 bg-white border border-teal-200/80 no-underline transition-colors"
          >
            Live Portrait Funnel
            <ExternalLink size={11} />
          </a>
        </div>
      </div>

      {/* Method Selection Pills */}
      <div>
        <div className="flex flex-wrap gap-2">
          {PORTRAIT_PAYMENT_OPTIONS.map((opt) => {
            const active = paymentMethods.includes(opt);
            return (
              <button
                key={opt}
                type="button"
                aria-pressed={active}
                onClick={() => onToggleMethod(opt)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold cursor-pointer transition-all border ${
                  active
                    ? "bg-teal-700 text-white border-teal-700 shadow-xs"
                    : "bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                }`}
              >
                <span>{opt}</span>
                {active && <Check size={13} strokeWidth={2.5} aria-hidden="true" />}
              </button>
            );
          })}
        </div>

        {otherActiveMethods.length > 0 && (
          <p className="flex items-start gap-1.5 text-xs text-slate-500 mt-3 mb-0">
            <Info size={13} className="text-teal-700 shrink-0 mt-0.5" />
            <span>
              Selected{" "}
              <strong className="text-slate-700">
                {otherActiveMethods.join(", ")}
              </strong>{" "}
              — include any handle, account, or settlement details in{" "}
              <strong className="text-slate-700">Payment Instructions</strong>{" "}
              below so clients know where to pay.
            </span>
          </p>
        )}
      </div>

      {/* Dynamic Payment Details Section */}
      <div className="pt-5 border-t border-slate-100 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900 m-0">
              Payment Details
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 mb-0">
              Active fields match your selected payment methods above.
            </p>
          </div>
          {activeDetailFields.length > 0 && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-[11px] font-semibold">
              {activeDetailFields.length} active{" "}
              {activeDetailFields.length === 1 ? "method" : "methods"}
            </span>
          )}
        </div>

        {/* Active Method Inputs (Highlighted Front and Center) */}
        {activeDetailFields.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {activeDetailFields.map((item) => (
              <div
                key={item.field}
                className="rounded-xl bg-teal-50/35 border border-teal-200/90 p-4 space-y-2 min-w-0"
              >
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor={`portrait-pay-${item.field}`}
                    className="text-[11px] font-bold uppercase tracking-wider text-teal-900"
                  >
                    {item.label}
                  </label>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100/80 text-emerald-800 text-[10px] font-bold">
                    <Check size={10} strokeWidth={3} aria-hidden="true" />
                    Active
                  </span>
                </div>
                <input
                  id={`portrait-pay-${item.field}`}
                  type="text"
                  value={item.value}
                  onChange={(e) => onChangeField(item.field, e.target.value)}
                  placeholder={item.placeholder}
                  className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-teal-200 rounded-lg focus:outline-none focus:border-teal-600 transition-colors"
                />
                <p className="text-[11px] text-slate-500 m-0 leading-relaxed">
                  {item.helper}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-4 text-xs text-slate-500">
            Select <strong>Venmo</strong>, <strong>PayPal</strong>, or{" "}
            <strong>Zelle</strong> above to configure direct handle or link
            details here.
          </div>
        )}

        {/* Collapsible Inactive Payment Fields (preserves saved values cleanly) */}
        {inactiveDetailFields.length > 0 && (
          <details className="group rounded-xl border border-slate-200/80 bg-[#fafaf8]">
            <summary className="list-none [&::-webkit-details-marker]:hidden cursor-pointer px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-500 hover:text-slate-800 select-none transition-colors">
              <span className="inline-flex items-center gap-1.5">
                <ChevronRight
                  size={14}
                  className="text-slate-400 transition-transform duration-200 group-open:rotate-90 shrink-0"
                  aria-hidden="true"
                />
                <span>
                  Other payment method fields (
                  {inactiveDetailFields.map((f) => f.methodName).join(", ")})
                </span>
              </span>
              {inactiveWithSavedValuesCount > 0 && (
                <span className="text-[10px] font-semibold text-slate-500 bg-white border border-slate-200 px-2 py-0.5 rounded-full">
                  {inactiveWithSavedValuesCount} saved
                </span>
              )}
            </summary>

            <div className="px-4 pb-4 pt-2 border-t border-slate-200/70 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {inactiveDetailFields.map((item) => (
                <div
                  key={item.field}
                  className="rounded-lg bg-white/80 border border-slate-200/80 p-3.5 space-y-2 opacity-80 focus-within:opacity-100 transition-opacity min-w-0"
                >
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor={`portrait-pay-inactive-${item.field}`}
                      className="text-[11px] font-bold uppercase tracking-wider text-slate-400"
                    >
                      {item.label}
                    </label>
                    <button
                      type="button"
                      onClick={() => onToggleMethod(item.methodName)}
                      className="text-[10px] font-semibold text-teal-700 hover:underline bg-transparent border-0 p-0 cursor-pointer"
                    >
                      Enable {item.methodName}
                    </button>
                  </div>
                  <input
                    id={`portrait-pay-inactive-${item.field}`}
                    type="text"
                    value={item.value}
                    onChange={(e) => onChangeField(item.field, e.target.value)}
                    placeholder={item.placeholder}
                    className="w-full px-3 py-2 text-sm text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 transition-colors"
                  />
                </div>
              ))}
            </div>
          </details>
        )}
      </div>

      {/* Richer Payment Instructions + 1-Click Preset Snippets */}
      <div className="pt-5 border-t border-slate-100 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="portrait-payment-instructions"
            className="block text-[11px] font-bold uppercase tracking-wider text-slate-500"
          >
            Payment Instructions (Shown to Client)
          </label>
          {isInstructionsModified && (
            <button
              type="button"
              onClick={() =>
                onChangeField(
                  "paymentInstructions",
                  PORTRAIT_FUNNEL_DEFAULTS.paymentInstructions
                )
              }
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-400 hover:text-slate-700 bg-transparent border-0 p-0 cursor-pointer"
            >
              <RotateCcw size={11} />
              Reset to Default
            </button>
          )}
        </div>

        <textarea
          id="portrait-payment-instructions"
          rows={4}
          value={paymentInstructions}
          onChange={(e) => onChangeField("paymentInstructions", e.target.value)}
          placeholder="Explain how and when clients should submit their retainer..."
          className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 resize-y leading-relaxed transition-colors"
        />

        <p className="flex items-start gap-1.5 text-xs text-slate-400 m-0 leading-relaxed">
          <Info size={13} className="shrink-0 mt-0.5 text-slate-400" />
          <span>
            Displayed to clients on <strong>Step 3 (Retainer Payment)</strong>{" "}
            during manual retainer settlement so they know how to send and label
            their payment.
          </span>
        </p>

        {/* 1-Click Appendable Preset Snippets */}
        <div className="rounded-xl bg-[#f8f9fb] border border-slate-200/80 p-3.5 space-y-2">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <Sparkles size={11} className="text-teal-700" />
            <span>Quick Insert Presets (appends to your text)</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {PORTRAIT_PAYMENT_PRESETS.map((preset) => {
              const alreadyIncluded = (paymentInstructions || "").includes(
                preset.snippet
              );
              return (
                <button
                  key={preset.id}
                  type="button"
                  disabled={alreadyIncluded}
                  onClick={() => appendPreset(preset.snippet)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                    alreadyIncluded
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200/80 cursor-default"
                      : "bg-white hover:bg-teal-50 text-slate-700 hover:text-teal-800 border-slate-200 hover:border-teal-200 cursor-pointer"
                  }`}
                >
                  {alreadyIncluded && <Check size={11} />}
                  <span>{preset.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
