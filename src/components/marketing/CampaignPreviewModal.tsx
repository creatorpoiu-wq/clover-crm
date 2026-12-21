"use client";

import { useEffect } from "react";
import Link from "next/link";
import { sanitizeHtml } from "@/lib/sanitize-html";
import {
  CheckCircle2,
  Clock,
  Copy,
  Edit3,
  Users,
  X,
} from "lucide-react";
import {
  formatAudienceLabel,
  formatCampaignSubjectDisplay,
  renderCampaignPreviewHtml,
  renderCampaignPreviewSubject,
} from "@/lib/campaign-templates";
import type { MarketingCampaignRecord } from "./MarketingCampaignsPanel";

interface CampaignPreviewModalProps {
  campaign: MarketingCampaignRecord | null;
  onClose: () => void;
}

export default function CampaignPreviewModal({
  campaign,
  onClose,
}: CampaignPreviewModalProps) {
  useEffect(() => {
    if (!campaign) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [campaign, onClose]);

  if (!campaign) return null;

  const sentCount = Number(campaign.sent_count) || 0;
  const openCount = Number(campaign.open_count) || 0;
  const openRatePct =
    sentCount > 0 ? Math.min(100, Math.round((openCount / sentCount) * 100)) : null;
  const cleanSubject = formatCampaignSubjectDisplay(campaign.subject);
  const audienceLabel = formatAudienceLabel(campaign.audience_criteria);

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={`Campaign preview: ${campaign.name}`}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="modal-box max-w-[660px] w-full p-0 overflow-hidden flex flex-col max-h-[88dvh]"
      >
        {/* Modal Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-slate-200 bg-white flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 truncate m-0">
                {campaign.name}
              </h2>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                  campaign.status === "Sent"
                    ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                    : campaign.status === "Draft"
                      ? "bg-amber-50 text-amber-800 border-amber-200"
                      : "bg-slate-100 text-slate-600 border-slate-200"
                }`}
              >
                {campaign.status === "Sent" ? (
                  <CheckCircle2 size={11} />
                ) : campaign.status === "Draft" ? (
                  <Edit3 size={11} />
                ) : (
                  <Clock size={11} />
                )}
                {campaign.status}
              </span>
            </div>
            <p className="text-xs text-slate-500 m-0 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1">
                <Users size={12} className="text-teal-700" /> {audienceLabel}
              </span>
              {campaign.sent_at && (
                <>
                  <span className="text-slate-300">•</span>
                  <span>
                    Sent {new Date(campaign.sent_at).toLocaleDateString()} at{" "}
                    {new Date(campaign.sent_at).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </>
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        {/* Metrics Strip (Sent Campaigns) */}
        {campaign.status === "Sent" && (
          <div className="px-5 sm:px-6 py-3 bg-slate-50 border-b border-slate-200 grid grid-cols-3 gap-4 shrink-0">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 m-0">
                Sent To
              </p>
              <p className="text-sm font-extrabold text-slate-900 tabular-nums mt-0.5 mb-0">
                {sentCount} {sentCount === 1 ? "contact" : "contacts"}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 m-0">
                Opened
              </p>
              <p className="text-sm font-extrabold text-teal-700 tabular-nums mt-0.5 mb-0">
                {openCount}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 m-0">
                Open Rate
              </p>
              <p className="text-sm font-extrabold text-emerald-700 tabular-nums mt-0.5 mb-0">
                {openRatePct !== null ? `${openRatePct}%` : "—"}
              </p>
            </div>
          </div>
        )}

        {/* Email Subject & Rendered Body Preview */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 bg-slate-50/50">
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-xs">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200/80 text-xs space-y-1">
              <div className="text-slate-500">
                <strong className="text-slate-700">Subject:</strong>{" "}
                {renderCampaignPreviewSubject(cleanSubject, "Jodi")}
              </div>
              <div className="text-[11px] text-slate-400">
                Variables shown with sample contact &ldquo;Jodi&rdquo;
              </div>
            </div>

            <div
              className="p-5 text-sm leading-relaxed text-slate-700 break-words"
              dangerouslySetInnerHTML={{
                __html: sanitizeHtml(renderCampaignPreviewHtml(campaign.body_html || "", "Jodi")),
              }}
            />
          </div>
        </div>

        {/* Modal Footer Actions */}
        <div className="px-5 sm:px-6 py-3.5 border-t border-slate-200 bg-white flex flex-wrap items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="btn btn-outline !py-2 !px-3.5 text-xs"
          >
            Close
          </button>

          {campaign.status === "Draft" ? (
            <Link
              href={`/dashboard/marketing/new?draftId=${campaign.id}`}
              className="btn btn-primary !py-2 !px-4 text-xs inline-flex items-center gap-1.5"
            >
              <Edit3 size={13} /> Edit Draft
            </Link>
          ) : (
            <Link
              href={`/dashboard/marketing/new?duplicateId=${campaign.id}`}
              className="btn btn-primary !py-2 !px-4 text-xs inline-flex items-center gap-1.5"
            >
              <Copy size={13} /> Duplicate Campaign
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
