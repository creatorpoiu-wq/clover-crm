"use client";

import React, { useEffect, useState } from "react";
import { X, Check, Eye } from "lucide-react";
import {
  QuestionnaireField,
  parseQuestionPrompt,
} from "@/lib/questionnaire-utils";

interface QuestionnaireClientPreviewProps {
  templateName: string;
  stepTitle?: string;
  stepSubtitle?: string;
  fields: QuestionnaireField[];
  onClose: () => void;
}

const FUNNEL_STEPS = ["Client Info", "Questionnaire", "Contract", "Payment"];

export default function QuestionnaireClientPreview({
  templateName,
  stepTitle,
  stepSubtitle,
  fields,
  onClose,
}: QuestionnaireClientPreviewProps) {
  const [sampleValues, setSampleValues] = useState<Record<number, any>>({});

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const title = stepTitle || "Tell Us About Your Day";
  const subtitle =
    stepSubtitle || "Help us prepare the perfect agreement for your event.";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="questionnaire-preview-title"
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[90vh] bg-[#f8f9fb] rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Bar */}
        <div className="px-5 py-3.5 bg-white border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200/80 text-[11px] font-bold uppercase tracking-wider shrink-0">
              <Eye size={11} aria-hidden="true" />
              Client View
            </span>
            <h2
              id="questionnaire-preview-title"
              className="text-sm font-bold text-slate-900 m-0 truncate"
            >
              {templateName}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close client preview"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 bg-transparent border-0 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Simulated Client Funnel Progress Bar */}
        <div className="bg-white border-b border-slate-200/80 px-4 sm:px-6 py-3 shrink-0">
          <div className="max-w-xl mx-auto flex items-center justify-between gap-2">
            {FUNNEL_STEPS.map((label, idx) => {
              const stepNum = idx + 1;
              const isPast = stepNum < 2;
              const isActive = stepNum === 2;
              return (
                <div
                  key={label}
                  className={`flex items-center ${
                    isActive || isPast ? "opacity-100" : "opacity-45"
                  } ${idx < FUNNEL_STEPS.length - 1 ? "flex-1 sm:flex-initial" : ""}`}
                >
                  <div
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-extrabold shrink-0 ${
                      isPast
                        ? "bg-teal-700 text-white"
                        : isActive
                        ? "bg-slate-900 text-white"
                        : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    {isPast ? <Check size={12} /> : stepNum}
                  </div>
                  <span className="hidden sm:inline ml-2 text-xs font-bold text-slate-800 whitespace-nowrap">
                    {label}
                  </span>
                  {idx < FUNNEL_STEPS.length - 1 && (
                    <div
                      className={`h-0.5 flex-1 sm:w-8 sm:flex-none mx-2 rounded-full ${
                        isPast ? "bg-teal-700" : "bg-slate-200"
                      }`}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Scrollable Client Form Preview */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="max-w-xl mx-auto bg-white rounded-2xl border border-slate-200/90 p-6 sm:p-8 shadow-xs">
            <div className="mb-7">
              <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900 m-0">
                {title}
              </h3>
              <p className="text-sm text-slate-500 mt-1.5 mb-0">{subtitle}</p>
            </div>

            {fields.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-400">
                No questions in this template yet.
              </div>
            ) : (
              <div className="space-y-5">
                {fields.map((field) => {
                  const parsed = parseQuestionPrompt(field.Label);
                  const val = sampleValues[field.Field_ID] ?? "";
                  const cleanPlaceholder = `Enter ${parsed.prompt
                    .replace(/[?!.:]+$/, "")
                    .toLowerCase()}...`;

                  if (field.Type === "checkbox") {
                    return (
                      <label
                        key={field.Field_ID}
                        className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={Boolean(val)}
                          onChange={(e) =>
                            setSampleValues((prev) => ({
                              ...prev,
                              [field.Field_ID]: e.target.checked,
                            }))
                          }
                          className="w-4 h-4 mt-0.5 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-800 break-words">
                            {parsed.prompt}
                            {field.Is_Required && (
                              <span className="text-red-500 ml-1">*</span>
                            )}
                          </div>
                          {parsed.helper && (
                            <div className="text-xs text-slate-500 mt-0.5 break-words">
                              {parsed.helper}
                            </div>
                          )}
                        </div>
                      </label>
                    );
                  }

                  return (
                    <div key={field.Field_ID} className="min-w-0">
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                        {parsed.prompt}
                        {field.Is_Required && (
                          <span className="text-red-500 ml-1">*</span>
                        )}
                      </label>
                      {parsed.helper && (
                        <p className="text-xs text-slate-500 mt-0 mb-2 leading-relaxed">
                          {parsed.helper}
                        </p>
                      )}

                      {field.Type === "textarea" ? (
                        <textarea
                          rows={3}
                          value={val}
                          onChange={(e) =>
                            setSampleValues((prev) => ({
                              ...prev,
                              [field.Field_ID]: e.target.value,
                            }))
                          }
                          placeholder={cleanPlaceholder}
                          className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600 resize-y"
                        />
                      ) : field.Type === "select" ? (
                        <select
                          value={val}
                          onChange={(e) =>
                            setSampleValues((prev) => ({
                              ...prev,
                              [field.Field_ID]: e.target.value,
                            }))
                          }
                          className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600"
                        >
                          <option value="">-- Select an option --</option>
                          {(field.Options || "")
                            .split(",")
                            .map((o) => o.trim())
                            .filter(Boolean)
                            .map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                        </select>
                      ) : (
                        <input
                          type={field.Type || "text"}
                          value={val}
                          onChange={(e) =>
                            setSampleValues((prev) => ({
                              ...prev,
                              [field.Field_ID]: e.target.value,
                            }))
                          }
                          placeholder={cleanPlaceholder}
                          className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex items-center justify-between pt-6 mt-7 border-t border-slate-100">
              <span className="text-xs font-semibold text-slate-400">
                ← Back to Step 1
              </span>
              <span className="px-5 py-2.5 rounded-lg bg-slate-900 text-white text-xs font-bold">
                Generate Contract →
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
