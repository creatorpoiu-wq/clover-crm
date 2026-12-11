"use client";

import Link from "next/link";
import {
  AlertCircle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Tags,
  Users,
} from "lucide-react";
import { CAMPAIGN_PIPELINE_STAGES } from "@/lib/campaign-templates";

interface CampaignAudienceCardProps {
  audienceType: "all" | "pipeline" | "tags";
  selectedStages: string[];
  selectedTags: string[];
  availableTags: string[];
  previewCount: number | null;
  totalEmailableContacts: number | null;
  onChangeAudienceType: (type: "all" | "pipeline" | "tags") => void;
  onToggleStage: (stage: string) => void;
  onSetStages: (stages: string[]) => void;
  onToggleTag: (tag: string) => void;
  onSetTags: (tags: string[]) => void;
  readiness: {
    hasName: boolean;
    hasSubject: boolean;
    hasBody: boolean;
    hasAudienceSelection: boolean;
    hasRecipients: boolean;
  };
}

export default function CampaignAudienceCard({
  audienceType,
  selectedStages,
  selectedTags,
  availableTags,
  previewCount,
  totalEmailableContacts,
  onChangeAudienceType,
  onToggleStage,
  onSetStages,
  onToggleTag,
  onSetTags,
  readiness,
}: CampaignAudienceCardProps) {
  const readinessChecks = [
    { label: "Internal Campaign Name", ok: readiness.hasName },
    { label: "Email Subject", ok: readiness.hasSubject },
    { label: "Email Body", ok: readiness.hasBody },
    {
      label:
        audienceType === "all"
          ? "At least 1 emailable contact"
          : audienceType === "pipeline"
            ? "Pipeline stage(s) selected"
            : "Tag(s) selected",
      ok: readiness.hasAudienceSelection && readiness.hasRecipients,
    },
  ];

  const completedChecks = readinessChecks.filter((c) => c.ok).length;
  const allReady = completedChecks === readinessChecks.length;

  return (
    <div className="space-y-4 lg:sticky lg:top-24">
      {/* Audience Selection Card */}
      <div className="crm-card p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-slate-900 m-0 flex items-center gap-2">
            <Users size={16} className="text-teal-700" /> Audience Selection
          </h3>
          <Link
            href="/dashboard/contacts"
            className="text-[11px] font-semibold text-teal-700 hover:text-teal-800 inline-flex items-center gap-0.5"
          >
            Contacts <ArrowUpRight size={12} />
          </Link>
        </div>

        {/* Radio Options */}
        <div className="space-y-2">
          {/* Option 1: All Contacts */}
          <label
            className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-colors ${
              audienceType === "all"
                ? "bg-teal-50/50 border-teal-300"
                : "bg-white border-slate-200 hover:border-slate-300"
            }`}
          >
            <input
              type="radio"
              name="audience"
              checked={audienceType === "all"}
              onChange={() => onChangeAudienceType("all")}
              className="mt-0.5 accent-teal-700"
            />
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900">All Contacts</div>
              <div className="text-[11px] text-slate-500">
                Send to every contact with an email address
              </div>
            </div>
          </label>

          {/* Option 2: By Pipeline Stage */}
          <div
            className={`rounded-xl border transition-colors ${
              audienceType === "pipeline"
                ? "bg-teal-50/50 border-teal-300"
                : "bg-white border-slate-200 hover:border-slate-300"
            }`}
          >
            <label className="flex items-start gap-2.5 p-3 cursor-pointer">
              <input
                type="radio"
                name="audience"
                checked={audienceType === "pipeline"}
                onChange={() => onChangeAudienceType("pipeline")}
                className="mt-0.5 accent-teal-700"
              />
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900">
                  By Pipeline Stage
                </div>
                <div className="text-[11px] text-slate-500">
                  Target leads or clients in specific project stages
                </div>
              </div>
            </label>

            {audienceType === "pipeline" && (
              <div className="px-3 pb-3 pt-1 border-t border-teal-200/60 space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-slate-600">
                    {selectedStages.length === 0
                      ? "Choose 1 or more stages"
                      : `${selectedStages.length} stage${
                          selectedStages.length === 1 ? "" : "s"
                        } selected`}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSetStages([...CAMPAIGN_PIPELINE_STAGES])}
                      className="text-teal-700 hover:underline font-semibold cursor-pointer"
                    >
                      All
                    </button>
                    {selectedStages.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onSetStages([])}
                        className="text-slate-500 hover:underline font-semibold cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {CAMPAIGN_PIPELINE_STAGES.map((stage) => {
                    const active = selectedStages.includes(stage);
                    return (
                      <button
                        key={stage}
                        type="button"
                        onClick={() => onToggleStage(stage)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                          active
                            ? "bg-teal-700 border-teal-700 text-white"
                            : "bg-white border-slate-200 text-slate-700 hover:border-teal-400"
                        }`}
                      >
                        {active && <Check size={10} />}
                        {stage}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Option 3: By Tag */}
          <div
            className={`rounded-xl border transition-colors ${
              audienceType === "tags"
                ? "bg-teal-50/50 border-teal-300"
                : "bg-white border-slate-200 hover:border-slate-300"
            }`}
          >
            <label className="flex items-start gap-2.5 p-3 cursor-pointer">
              <input
                type="radio"
                name="audience"
                checked={audienceType === "tags"}
                onChange={() => onChangeAudienceType("tags")}
                className="mt-0.5 accent-teal-700"
              />
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 flex items-center gap-1">
                  <Tags size={12} className="text-teal-700" /> By Tag
                </div>
                <div className="text-[11px] text-slate-500">
                  Target contacts grouped by custom CRM tags
                </div>
              </div>
            </label>

            {audienceType === "tags" && (
              <div className="px-3 pb-3 pt-1 border-t border-teal-200/60 space-y-2">
                {availableTags.length > 0 ? (
                  <>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-slate-600">
                        {selectedTags.length === 0
                          ? "Choose 1 or more tags"
                          : `${selectedTags.length} tag${
                              selectedTags.length === 1 ? "" : "s"
                            } selected`}
                      </span>
                      {selectedTags.length > 0 && (
                        <button
                          type="button"
                          onClick={() => onSetTags([])}
                          className="text-slate-500 hover:underline font-semibold cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {availableTags.map((tag) => {
                        const active = selectedTags.includes(tag);
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => onToggleTag(tag)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                              active
                                ? "bg-teal-700 border-teal-700 text-white"
                                : "bg-white border-slate-200 text-slate-700 hover:border-teal-400"
                            }`}
                          >
                            {active && <Check size={10} />}
                            {tag}
                          </button>
                        );
                      })}
                    </div>
                  </>
                ) : (
                  <div className="text-xs text-slate-500 py-1">
                    No tags found on your contacts yet.{" "}
                    <Link
                      href="/dashboard/contacts"
                      className="text-teal-700 font-semibold hover:underline"
                    >
                      Add tags in Contacts
                    </Link>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Estimated Recipients Callout */}
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-center">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 m-0">
            Estimated Recipients
          </p>
          <p className="text-3xl font-extrabold text-teal-700 tabular-nums my-1">
            {previewCount === null ? "…" : previewCount}
          </p>
          <p className="text-[11px] text-slate-500 m-0">
            Excludes contacts without emails
          </p>
          {audienceType !== "all" &&
            totalEmailableContacts !== null &&
            previewCount !== null && (
              <p className="text-[11px] text-slate-400 mt-1 mb-0">
                {previewCount} of {totalEmailableContacts} emailable contacts match filter
              </p>
            )}
        </div>
      </div>

      {/* Pre-Send Readiness Card */}
      <div className="crm-card p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
            Send Readiness
          </span>
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
              allReady
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                : "bg-amber-50 text-amber-800 border border-amber-200"
            }`}
          >
            {allReady ? "Ready to Send" : `${completedChecks}/${readinessChecks.length} complete`}
          </span>
        </div>

        <ul className="space-y-1.5 m-0 p-0 list-none">
          {readinessChecks.map((item) => (
            <li
              key={item.label}
              className={`flex items-center gap-2 text-xs ${
                item.ok ? "text-slate-600" : "text-amber-800 font-medium"
              }`}
            >
              {item.ok ? (
                <CheckCircle2 size={14} className="text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle size={14} className="text-amber-500 shrink-0" />
              )}
              <span>{item.label}</span>
            </li>
          ))}
        </ul>

        <p className="text-[11px] text-slate-400 m-0 pt-2 border-t border-slate-100">
          You can save a draft at any time, even with incomplete fields.
        </p>
      </div>
    </div>
  );
}
