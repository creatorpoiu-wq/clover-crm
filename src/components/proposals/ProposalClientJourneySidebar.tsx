"use client";

import React from "react";
import { Check, Circle, AlertCircle, Sparkles } from "lucide-react";
import { ReadinessItem } from "@/lib/proposal-builder-utils";

interface ProposalClientJourneySidebarProps {
  readinessItems: ReadinessItem[];
  hasUnsavedChanges: boolean;
  proposalStatus: string;
  selectedClientName?: string;
  selectedPackageSummary?: string;
  selectedQuestionnaireName?: string;
  selectedContractName?: string;
  hasPersonalization?: boolean;
}

export default function ProposalClientJourneySidebar({
  readinessItems,
  hasUnsavedChanges,
  proposalStatus,
  selectedClientName,
  selectedPackageSummary,
  selectedQuestionnaireName,
  selectedContractName,
  hasPersonalization = false,
}: ProposalClientJourneySidebarProps) {
  const completedCount = readinessItems.filter((item) => item.ready).length;
  const totalRequired = readinessItems.length;
  const isAllReady = completedCount === totalRequired;
  const progressPct = Math.round((completedCount / totalRequired) * 100);

  const scrollToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  const journeySteps = [
    {
      n: 1,
      title: "Review Proposal",
      done: Boolean(selectedPackageSummary),
      desc: selectedPackageSummary
        ? `${selectedPackageSummary}${
            hasPersonalization ? " • Personalized" : ""
          }`
        : "Client views your tailored package, cover, and personal note.",
    },
    {
      n: 2,
      title: "Client Info",
      done: Boolean(selectedClientName),
      desc: selectedClientName
        ? `Prepared for ${selectedClientName} to confirm contact details.`
        : "Client confirms their contact and event details.",
    },
    {
      n: 3,
      title: "Questionnaire",
      done: Boolean(selectedQuestionnaireName),
      desc: selectedQuestionnaireName
        ? `Uses "${selectedQuestionnaireName}"`
        : "Select a questionnaire template to collect event details.",
    },
    {
      n: 4,
      title: "Sign Contract",
      done: Boolean(selectedContractName),
      desc: selectedContractName
        ? `Uses "${selectedContractName}"`
        : "Select a contract template for digital signing.",
    },
    {
      n: 5,
      title: "Pay Retainer",
      done: isAllReady,
      desc: isAllReady
        ? "Client submits retainer online and receives their private Portal PIN."
        : "Secures the booking once the steps above are configured.",
    },
  ];

  return (
    <aside className="lg:sticky lg:top-6 space-y-4 min-w-0">
      {/* Card 1: Readiness Checklist */}
      <div className="rounded-2xl bg-white border border-slate-200/90 p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h3 className="text-sm font-extrabold text-slate-900 m-0">
            Send Readiness
          </h3>
          <div className="flex items-center gap-2">
            {hasUnsavedChanges && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-semibold">
                <span
                  className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"
                  aria-hidden="true"
                />
                Unsaved
              </span>
            )}
            <span
              className={`text-xs font-bold tabular-nums px-2 py-0.5 rounded-full ${
                isAllReady
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {completedCount}/{totalRequired} ready
            </span>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden mb-4">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              isAllReady ? "bg-emerald-500" : "bg-teal-600"
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <ul className="list-none p-0 m-0 space-y-2">
          {readinessItems.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => scrollToSection(item.targetSectionId)}
                className={`w-full text-left flex items-start gap-2.5 p-2.5 rounded-xl border transition-colors cursor-pointer ${
                  item.ready
                    ? "bg-emerald-50/40 border-emerald-200/60 hover:bg-emerald-50/70"
                    : "bg-slate-50/70 border-slate-200/70 hover:bg-slate-100/70"
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-full inline-flex items-center justify-center shrink-0 mt-0.5 ${
                    item.ready
                      ? "bg-emerald-600 text-white"
                      : "bg-white border border-slate-300 text-slate-300"
                  }`}
                >
                  {item.ready ? (
                    <Check size={11} strokeWidth={3} aria-hidden="true" />
                  ) : (
                    <Circle size={8} aria-hidden="true" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-slate-800">
                    {item.label}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate mt-0.5">
                    {item.detail}
                  </div>
                  {item.warning && (
                    <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 mt-1">
                      <AlertCircle size={11} className="shrink-0" />
                      <span>{item.warning}</span>
                    </div>
                  )}
                </div>
              </button>
            </li>
          ))}
        </ul>

        <div
          className={`mt-4 pt-3 border-t border-slate-100 text-xs flex items-center gap-1.5 ${
            isAllReady ? "text-emerald-700 font-semibold" : "text-slate-500"
          }`}
        >
          {isAllReady ? (
            <>
              <Sparkles size={13} className="shrink-0" />
              <span>
                {proposalStatus === "Sent"
                  ? "Proposal has been sent to the client."
                  : proposalStatus === "Accepted"
                  ? "Proposal accepted by the client."
                  : "All required details are ready to send!"}
              </span>
            </>
          ) : (
            <span>
              Complete the remaining {totalRequired - completedCount}{" "}
              {totalRequired - completedCount === 1 ? "item" : "items"} before
              sending.
            </span>
          )}
        </div>
      </div>

      {/* Card 2: Dynamic Client Journey */}
      <div className="rounded-2xl bg-white border border-slate-200/90 p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
        <div className="flex items-center justify-between gap-2 mb-4">
          <h3 className="text-sm font-extrabold text-slate-900 m-0">
            Client Journey
          </h3>
          <span className="text-[11px] font-semibold text-slate-400">
            5-step flow
          </span>
        </div>

        <ol className="list-none p-0 m-0 space-y-3.5 relative">
          {journeySteps.map((step, idx) => (
            <li key={step.n} className="flex items-start gap-3 relative">
              {/* Vertical connector line */}
              {idx < journeySteps.length - 1 && (
                <span
                  aria-hidden="true"
                  className={`absolute left-[11px] top-6 bottom-[-14px] w-[2px] ${
                    step.done ? "bg-teal-200" : "bg-slate-100"
                  }`}
                />
              )}

              <div
                className={`relative z-10 w-6 h-6 rounded-full flex items-center justify-center font-extrabold text-[11px] shrink-0 transition-colors ${
                  step.done
                    ? "bg-teal-700 text-white"
                    : "bg-slate-100 text-slate-500"
                }`}
              >
                {step.done ? <Check size={12} strokeWidth={3} /> : step.n}
              </div>

              <div className="min-w-0 flex-1 pt-0.5">
                <div
                  className={`text-xs font-bold ${
                    step.done ? "text-slate-900" : "text-slate-700"
                  }`}
                >
                  {step.title}
                </div>
                <div className="text-xs text-slate-500 mt-0.5 leading-relaxed break-words">
                  {step.desc}
                </div>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </aside>
  );
}
