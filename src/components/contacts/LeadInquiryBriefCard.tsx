"use client";

import React from "react";
import {
  Calendar,
  MapPin,
  Clock,
  Tag,
  FileText,
  Trash2,
  Reply,
  FileSignature,
  ChevronRight,
  Sparkles,
  Loader2,
} from "lucide-react";
import { parseContactFormSubmission } from "@/lib/contact-inquiry-parser";
import { getServiceBadgeStyle, stripHtmlAndEntities } from "@/lib/hub-utils";

export interface ContactCommunicationItem {
  Communication_ID: number;
  Inquiry_ID?: number | null;
  Last_Contact_Date: string;
  Last_Contact_By: string;
  Message: string;
}

interface LeadInquiryBriefCardProps {
  comm: ContactCommunicationItem;
  contactName: string;
  fallbackEventDate?: string | null;
  fallbackLeadSource?: string | null;
  questionnaireData?: Record<string, any> | null;
  onDelete: (commId: number) => void;
  onDraftReply: (comm: ContactCommunicationItem) => void;
  onCreateProposal: (comm: ContactCommunicationItem) => void;
  isCreatingProposal?: boolean;
}

function formatSafeTimestamp(dStr?: string | null): string {
  if (!dStr) return "Unknown date";
  const hasTz = dStr.endsWith("Z") || /[+-]\d{2}:?\d{2}$/.test(dStr);
  const d = new Date(hasTz ? dStr : `${dStr}Z`);
  if (Number.isNaN(d.getTime())) return "Invalid date";
  const datePart = d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const timePart = d.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
  return `${datePart} • ${timePart}`;
}

export default function LeadInquiryBriefCard({
  comm,
  contactName,
  fallbackEventDate,
  fallbackLeadSource,
  questionnaireData,
  onDelete,
  onDraftReply,
  onCreateProposal,
  isCreatingProposal = false,
}: LeadInquiryBriefCardProps) {
  const displayDate = formatSafeTimestamp(comm.Last_Contact_Date);
  const isOutgoing =
    comm.Last_Contact_By === "Me" ||
    /vendor|you|\(ai\)/i.test(comm.Last_Contact_By || "");

  const parsed = parseContactFormSubmission(
    comm.Message,
    questionnaireData,
    fallbackEventDate,
    fallbackLeadSource
  );

  // Regular (non-form) conversation message
  if (!parsed.isFormSubmission) {
    const cleanText = stripHtmlAndEntities(comm.Message || "") || "No notes.";
    return (
      <article
        className={`rounded-xl border p-4 transition-colors min-w-0 ${
          isOutgoing
            ? "bg-[#f8fdfb] border-[#d8eee6]"
            : "bg-[#fafaf8] border-[#efede7]"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-semibold text-sm text-slate-900 truncate">
              {isOutgoing ? "You" : contactName}
            </span>
            <span
              className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                isOutgoing
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-slate-200/70 text-slate-600"
              }`}
            >
              {isOutgoing ? "Sent" : "Received"}
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <time className="text-xs text-slate-400 tabular-nums">
              {displayDate}
            </time>
            <button
              type="button"
              onClick={() => onDelete(comm.Communication_ID)}
              className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors bg-transparent border-0 cursor-pointer"
              title="Delete conversation"
              aria-label="Delete conversation"
            >
              <Trash2 size={14} />
            </button>
          </div>
        </div>

        <p className="text-sm text-slate-600 leading-relaxed m-0 whitespace-pre-wrap break-words">
          {cleanText}
        </p>
      </article>
    );
  }

  // Structured Lead Inquiry Brief Card
  const serviceBadge = parsed.service
    ? getServiceBadgeStyle(parsed.service)
    : null;

  const metaItems: Array<{
    key: string;
    label: string;
    value: string;
    icon: React.ReactNode;
  }> = [];

  if (parsed.eventDate) {
    metaItems.push({
      key: "eventDate",
      label: "Event Date",
      value: parsed.eventDate,
      icon: <Calendar size={13} className="text-[#4da685] shrink-0" />,
    });
  }
  if (parsed.venue) {
    metaItems.push({
      key: "venue",
      label: "Venue",
      value: parsed.venue,
      icon: <MapPin size={13} className="text-[#4da685] shrink-0" />,
    });
  }
  if (parsed.coverage) {
    metaItems.push({
      key: "coverage",
      label: "Coverage Length",
      value: parsed.coverage,
      icon: <Clock size={13} className="text-[#4da685] shrink-0" />,
    });
  }
  if (parsed.leadSource) {
    metaItems.push({
      key: "leadSource",
      label: "Lead Source",
      value: parsed.leadSource,
      icon: <Tag size={13} className="text-[#4da685] shrink-0" />,
    });
  }

  return (
    <article
      aria-label="Lead inquiry brief"
      className="rounded-xl bg-white border border-[#e9e6de] shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden min-w-0"
    >
      {/* Brief Header */}
      <div className="px-4 py-3 bg-[#faf9f6] border-b border-[#efede7] flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#e8f5f0] text-[#2b7a5e] text-[11px] font-bold uppercase tracking-wider">
            <Sparkles size={11} aria-hidden="true" />
            Lead Inquiry Brief
          </span>
          {parsed.formName && (
            <span className="text-xs font-medium text-slate-500 truncate max-w-[220px]">
              via {parsed.formName}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <time className="text-xs text-slate-400 tabular-nums">
            {displayDate}
          </time>
          <button
            type="button"
            onClick={() => onDelete(comm.Communication_ID)}
            className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors bg-transparent border-0 cursor-pointer"
            title="Delete inquiry submission"
            aria-label="Delete inquiry submission"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      {/* Key-Value Brief Grid */}
      <div className="p-4 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          {serviceBadge && (
            <span
              className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border ${serviceBadge.className}`}
            >
              {serviceBadge.label}
            </span>
          )}
          {parsed.leadSource && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200/70">
              <Tag size={11} className="text-slate-400" aria-hidden="true" />
              {parsed.leadSource}
            </span>
          )}
        </div>

        {(metaItems.length > 0 || parsed.extraFields.length > 0) && (
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 m-0">
            {metaItems.map((item) => (
              <div
                key={item.key}
                className="flex items-start gap-2 min-w-0 bg-[#fbfbf9] rounded-lg px-3 py-2 border border-[#f0eee8]"
              >
                <span className="mt-0.5" aria-hidden="true">
                  {item.icon}
                </span>
                <div className="min-w-0">
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    {item.label}
                  </dt>
                  <dd className="text-sm font-medium text-slate-900 mt-0.5 m-0 break-words">
                    {item.value}
                  </dd>
                </div>
              </div>
            ))}

            {parsed.extraFields.map((field) => (
              <div
                key={field.label}
                className="flex items-start gap-2 min-w-0 bg-[#fbfbf9] rounded-lg px-3 py-2 border border-[#f0eee8]"
              >
                <FileText
                  size={13}
                  className="text-slate-400 mt-0.5 shrink-0"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    {field.label}
                  </dt>
                  <dd className="text-sm font-medium text-slate-900 mt-0.5 m-0 break-words">
                    {field.value}
                  </dd>
                </div>
              </div>
            ))}
          </dl>
        )}

        {/* Notes / Additional Details */}
        {parsed.notes && (
          <div className="rounded-lg bg-[#faf9f6] border border-[#efede7] px-3.5 py-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
              Notes
            </div>
            <p className="text-sm text-slate-700 leading-relaxed m-0 whitespace-pre-wrap break-words">
              {parsed.notes}
            </p>
          </div>
        )}

        {/* Collapsible Raw Submission Disclosure (hides raw/empty trailing fields like Style Config:) */}
        <details className="group rounded-lg border border-transparent open:border-[#efede7] open:bg-[#fafaf8] transition-colors">
          <summary className="list-none [&::-webkit-details-marker]:hidden cursor-pointer inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 py-1 px-1.5 rounded select-none transition-colors">
            <ChevronRight
              size={14}
              className="text-slate-400 transition-transform duration-200 group-open:rotate-90 shrink-0"
              aria-hidden="true"
            />
            <span>View raw submission</span>
          </summary>
          <pre className="mt-1 px-3 pb-3 pt-2 text-xs text-slate-600 font-mono whitespace-pre-wrap break-words border-t border-[#efede7] m-0 overflow-x-auto">
            {parsed.rawText}
          </pre>
        </details>
      </div>

      {/* Quick Actions Footer */}
      <div className="px-4 py-2.5 bg-[#faf9f6] border-t border-[#efede7] flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onDraftReply(comm)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#4da685] hover:bg-[#3f8f71] text-white text-xs font-semibold border-0 cursor-pointer transition-colors"
          >
            <Reply size={13} aria-hidden="true" />
            Draft Reply
          </button>

          <button
            type="button"
            onClick={() => onCreateProposal(comm)}
            disabled={isCreatingProposal}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold border border-slate-200 cursor-pointer transition-colors disabled:opacity-60 disabled:cursor-wait"
          >
            {isCreatingProposal ? (
              <Loader2 size={13} className="animate-spin" aria-hidden="true" />
            ) : (
              <FileSignature size={13} className="text-[#4da685]" aria-hidden="true" />
            )}
            {isCreatingProposal ? "Creating..." : "Create Proposal"}
          </button>
        </div>

        <span className="text-[11px] text-slate-400">
          Submitted by {parsed.contactName || contactName}
        </span>
      </div>
    </article>
  );
}
