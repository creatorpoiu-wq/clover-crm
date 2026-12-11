"use client";

import React from "react";
import Link from "next/link";
import {
  RotateCcw,
  Eye,
  ExternalLink,
  Package,
  ClipboardList,
  FileSignature,
  Info,
  AlertTriangle,
} from "lucide-react";
import {
  BOOKING_FUNNEL_DEFAULTS,
  FUNNEL_STEP_META,
  FunnelStepCopy,
} from "@/lib/booking-funnel-defaults";

interface StepTextEditorProps {
  steps: FunnelStepCopy[];
  publicLink: string | null;
  onUpdateStep: (index: number, field: "title" | "subtitle", value: string) => void;
  onResetStep: (index: number) => void;
  onResetAllSteps: () => void;
}

export default function StepTextEditor({
  steps,
  publicLink,
  onUpdateStep,
  onResetStep,
  onResetAllSteps,
}: StepTextEditorProps) {
  const safeSteps = FUNNEL_STEP_META.map(
    (meta, idx) => steps[idx] || BOOKING_FUNNEL_DEFAULTS.steps[idx]
  );

  const hasAnyStepChangedFromDefault = safeSteps.some((step, idx) => {
    const def = BOOKING_FUNNEL_DEFAULTS.steps[idx];
    return step.title !== def.title || step.subtitle !== def.subtitle;
  });

  const hasLegacyStep1Copy =
    safeSteps[0]?.title?.trim().toLowerCase() === "choose your experience";

  return (
    <div className="space-y-5 min-w-0">
      {/* 4-Step Client Flow Map + Quick Links */}
      <div className="rounded-xl bg-white border border-slate-200/90 p-4 sm:p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-slate-900 m-0">
              Live 4-Step Checkout Flow
            </h2>
            <p className="text-xs text-slate-500 mt-1 mb-0">
              Clients choose their package and add-ons on the Welcome Guide
              first, then progress through these 4 checkout steps in{" "}
              <code className="text-[11px] bg-slate-100 px-1.5 py-0.5 rounded text-slate-700">
                /booking
              </code>
              .
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasAnyStepChangedFromDefault && (
              <button
                type="button"
                onClick={onResetAllSteps}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 border border-slate-200 cursor-pointer transition-colors"
              >
                <RotateCcw size={12} />
                Reset All Steps
              </button>
            )}
            {publicLink && (
              <a
                href={publicLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-teal-700 hover:bg-teal-50 bg-white border border-teal-200/80 no-underline transition-colors"
              >
                Live Wedding Funnel
                <ExternalLink size={12} />
              </a>
            )}
          </div>
        </div>

        {/* Visual Progress Bar Synced with BookingFunnel.tsx */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {FUNNEL_STEP_META.map((meta) => (
            <div
              key={meta.stepNumber}
              className="flex items-center gap-2.5 rounded-lg bg-slate-50/90 border border-slate-200/70 px-3 py-2 min-w-0"
            >
              <span className="w-6 h-6 rounded-full bg-slate-900 text-white text-[11px] font-extrabold flex items-center justify-center shrink-0">
                {meta.stepNumber}
              </span>
              <span className="text-xs font-bold text-slate-800 truncate">
                {meta.shortLabel}
              </span>
            </div>
          ))}
        </div>

        {/* Related Builders Shortcut Row */}
        <div className="flex flex-wrap items-center gap-2 mt-4 pt-3.5 border-t border-slate-100 text-xs">
          <span className="text-slate-400 font-semibold">Related builders:</span>
          <Link
            href="/dashboard/services"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-50 hover:bg-slate-100 text-slate-700 font-medium border border-slate-200/80 no-underline transition-colors"
          >
            <Package size={12} className="text-teal-700" />
            Services &amp; Packages
          </Link>
          <Link
            href="/dashboard/questionnaire"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-50 hover:bg-slate-100 text-slate-700 font-medium border border-slate-200/80 no-underline transition-colors"
          >
            <ClipboardList size={12} className="text-teal-700" />
            Questionnaires
          </Link>
          <Link
            href="/dashboard/templates?tab=contracts"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-50 hover:bg-slate-100 text-slate-700 font-medium border border-slate-200/80 no-underline transition-colors"
          >
            <FileSignature size={12} className="text-teal-700" />
            Contract Templates
          </Link>
        </div>
      </div>

      {/* Legacy Copy Alignment Notice (only shown if Step 1 still has the old Packages heading) */}
      {hasLegacyStep1Copy && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <AlertTriangle
              size={16}
              className="text-amber-600 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <p className="text-xs text-amber-900 m-0 leading-relaxed">
              <strong>Step 1 copy tip:</strong> Step 1 in the live funnel now
              collects <strong>Client Info</strong> (packages are selected on the
              Welcome Guide). You can reset Step 1 to the aligned default copy in
              one click.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onResetStep(0)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold border-0 cursor-pointer shrink-0 transition-colors"
          >
            <RotateCcw size={12} />
            Align Step 1 Copy
          </button>
        </div>
      )}

      {/* Individual Step Editor Cards with Side-by-Side Live Preview */}
      {FUNNEL_STEP_META.map((meta, i) => {
        const step = safeSteps[i];
        const def = BOOKING_FUNNEL_DEFAULTS.steps[i];
        const isModified =
          step.title !== def.title || step.subtitle !== def.subtitle;

        return (
          <div
            key={meta.stepNumber}
            className="rounded-xl bg-white border border-slate-200/90 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] min-w-0"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200/80 text-[11px] font-extrabold uppercase tracking-wider">
                  {meta.badge}
                </span>
                {isModified && (
                  <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                    Customized
                  </span>
                )}
              </div>

              {isModified && (
                <button
                  type="button"
                  onClick={() => onResetStep(i)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-400 hover:text-slate-700 bg-transparent border-0 p-1 cursor-pointer transition-colors"
                >
                  <RotateCcw size={12} />
                  Reset to Default
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Inputs (7 cols) */}
              <div className="lg:col-span-7 space-y-3.5 min-w-0">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Heading
                  </label>
                  <input
                    type="text"
                    value={step.title}
                    onChange={(e) => onUpdateStep(i, "title", e.target.value)}
                    placeholder={def.title}
                    className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Subheading
                  </label>
                  <input
                    type="text"
                    value={step.subtitle}
                    onChange={(e) => onUpdateStep(i, "subtitle", e.target.value)}
                    placeholder={def.subtitle}
                    className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 transition-colors"
                  />
                </div>

                <p className="flex items-start gap-1.5 text-xs text-slate-400 m-0 leading-relaxed">
                  <Info size={13} className="shrink-0 mt-0.5 text-slate-400" />
                  <span>{meta.placementNote}</span>
                </p>
              </div>

              {/* Live Client Header Preview (5 cols) */}
              <div className="lg:col-span-5 rounded-xl bg-[#f8f9fb] border border-slate-200/80 p-4 min-w-0">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <Eye size={11} />
                    Client Funnel Preview
                  </span>
                  <span className="text-[10px] font-semibold text-slate-500 bg-white px-2 py-0.5 rounded-full border border-slate-200/80">
                    Step {meta.stepNumber} of 4 • {meta.shortLabel}
                  </span>
                </div>

                <div className="rounded-lg bg-white border border-slate-200/70 px-4 py-5 text-center shadow-[0_1px_2px_rgba(15,23,42,0.02)]">
                  <div className="text-base font-extrabold text-slate-900 leading-snug break-words">
                    {step.title?.trim() || def.title}
                  </div>
                  <p className="text-xs text-slate-500 mt-1.5 mb-0 leading-relaxed break-words">
                    {step.subtitle?.trim() || def.subtitle}
                  </p>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
