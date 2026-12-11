"use client";

import React from "react";
import Link from "next/link";
import {
  Eye,
  ExternalLink,
  Info,
  RotateCcw,
  Package,
  ClipboardList,
  FileSignature,
} from "lucide-react";
import {
  PORTRAIT_FUNNEL_DEFAULTS,
  PORTRAIT_STEP_META,
  PortraitStepCopy,
} from "@/lib/portrait-funnel-defaults";

interface PortraitStepTextEditorProps {
  steps: PortraitStepCopy[];
  liveFunnelHref: string;
  onUpdateStep: (
    index: number,
    field: "title" | "subtitle",
    value: string
  ) => void;
  onResetStep: (index: number) => void;
  onResetAll: () => void;
}

export default function PortraitStepTextEditor({
  steps,
  liveFunnelHref,
  onUpdateStep,
  onResetStep,
  onResetAll,
}: PortraitStepTextEditorProps) {
  const safeSteps = PORTRAIT_STEP_META.map(
    (_, idx) => steps[idx] || PORTRAIT_FUNNEL_DEFAULTS.steps[idx]
  );

  const hasAnyModified = safeSteps.some((st, idx) => {
    const def = PORTRAIT_FUNNEL_DEFAULTS.steps[idx];
    return st.title !== def.title || st.subtitle !== def.subtitle;
  });

  return (
    <div className="space-y-5 min-w-0">
      {/* 3-Step Flow Summary & Shortcuts */}
      <div className="rounded-xl bg-[#f8f9fb] border border-slate-200/80 p-4 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-slate-900 m-0">
              Portrait Booking Flow (3 Steps)
            </h2>
            <p className="text-xs text-slate-500 mt-1 mb-0">
              These headings appear across your live portrait booking widget (
              <code className="text-[11px] bg-white px-1.5 py-0.5 rounded border border-slate-200 text-slate-700">
                /portrait/book
              </code>
              ).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {hasAnyModified && (
              <button
                type="button"
                onClick={onResetAll}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-50 border border-slate-200 cursor-pointer transition-colors"
              >
                <RotateCcw size={12} />
                Reset All Steps
              </button>
            )}
            <a
              href={liveFunnelHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-teal-700 hover:bg-teal-50 bg-white border border-teal-200/80 no-underline transition-colors"
            >
              Live Portrait Funnel
              <ExternalLink size={12} />
            </a>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {PORTRAIT_STEP_META.map((meta) => (
            <div
              key={meta.stepNumber}
              className="flex items-center gap-2.5 rounded-lg bg-white border border-slate-200/80 px-3 py-2"
            >
              <span className="w-6 h-6 rounded-full bg-slate-900 text-white text-[11px] font-extrabold inline-flex items-center justify-center shrink-0">
                {meta.stepNumber}
              </span>
              <span className="text-xs font-bold text-slate-800 truncate">
                {meta.shortLabel}
              </span>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/70 text-xs">
          <span className="text-slate-400 font-semibold">Related builders:</span>
          <Link
            href="/dashboard/services"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white hover:bg-slate-50 text-slate-700 font-medium border border-slate-200/80 no-underline transition-colors"
          >
            <Package size={12} className="text-teal-700" />
            Services
          </Link>
          <Link
            href="/dashboard/questionnaire"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white hover:bg-slate-50 text-slate-700 font-medium border border-slate-200/80 no-underline transition-colors"
          >
            <ClipboardList size={12} className="text-teal-700" />
            Questionnaires
          </Link>
          <Link
            href="/dashboard/templates?tab=contracts"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white hover:bg-slate-50 text-slate-700 font-medium border border-slate-200/80 no-underline transition-colors"
          >
            <FileSignature size={12} className="text-teal-700" />
            Contract Templates
          </Link>
        </div>
      </div>

      {/* Individual Step Cards */}
      {PORTRAIT_STEP_META.map((meta, i) => {
        const step = safeSteps[i];
        const def = PORTRAIT_FUNNEL_DEFAULTS.steps[i];
        const isModified =
          step.title !== def.title || step.subtitle !== def.subtitle;

        return (
          <div
            key={meta.stepNumber}
            className="rounded-xl bg-white border border-slate-200/90 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.02)] min-w-0"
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
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-400 hover:text-slate-700 bg-transparent border-0 p-1 cursor-pointer"
                >
                  <RotateCcw size={12} />
                  Reset to Default
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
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
                    onChange={(e) =>
                      onUpdateStep(i, "subtitle", e.target.value)
                    }
                    placeholder={def.subtitle}
                    className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 transition-colors"
                  />
                </div>
                <p className="flex items-start gap-1.5 text-xs text-slate-400 m-0 leading-relaxed">
                  <Info size={13} className="shrink-0 mt-0.5" />
                  <span>{meta.placementNote}</span>
                </p>
              </div>

              <div className="lg:col-span-5 rounded-xl bg-[#f8f9fb] border border-slate-200/80 p-4 min-w-0">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <Eye size={11} />
                    Client Header Preview
                  </span>
                  <span className="text-[10px] font-semibold text-slate-500 bg-white px-2 py-0.5 rounded-full border border-slate-200/80">
                    Step {meta.stepNumber} of 3 • {meta.shortLabel}
                  </span>
                </div>
                <div className="rounded-lg bg-white border border-slate-200/70 px-4 py-5 text-center">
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
