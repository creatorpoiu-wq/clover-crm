"use client";

import React from "react";
import { ChevronDown, Sparkles } from "lucide-react";
import {
  parseFormSubmission,
  stripHtmlAndEntities,
} from "@/lib/hub-utils";

export interface InquirySummaryProps {
  /** Raw form-submission text from Communications.Message */
  rawMessage?: string;
  /** Optional structured Questionnaire_Data from Inquiry */
  questionnaireData?: Record<string, any> | null;
  /** Fallback event & contact fields from Inquiry / Contact */
  serviceType?: string | null;
  eventDate?: string | null;
  clientName?: string | null;
  clientEmail?: string | null;
  clientPhone?: string | null;
  timestamp?: string | null;
  /** Optional explicit overrides for standalone or preview usage */
  explicitData?: {
    badgeLabel?: string;
    service?: string;
    eventDate?: string;
    coverage?: string;
    venue?: string;
    notes?: string;
    secondaryDetails?: Array<{ label: string; value: string }>;
  };
}

function formatEditorialTimestamp(dateStr?: string | null): string {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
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

const CORE_LABEL_PATTERN =
  /\b(service|session\s*type|event\s*type|package|event\s*date|wedding\s*date|preferred\s*date|date|coverage|duration|hours?|venue|location|ceremony|reception|notes?|additional\s*details?|message|vision|details?|tell\s*us)\b/i;

const NOTES_LABEL_PATTERN =
  /\b(notes?|additional\s*details?|message|vision|comments?|about\s*your|tell\s*us)\b/i;

export default function InquirySummaryCard({
  rawMessage,
  questionnaireData,
  serviceType,
  eventDate,
  clientName,
  clientEmail,
  clientPhone,
  timestamp,
  explicitData,
}: InquirySummaryProps) {
  const parsed = parseFormSubmission(rawMessage, questionnaireData, eventDate);

  const badgeLabel =
    explicitData?.badgeLabel ||
    (parsed.formTitle ? "Submitted Form" : "Initial Inquiry");

  const resolvedService =
    explicitData?.service ||
    parsed.fields.find((f) => /\b(service|session\s*type|event\s*type|package)\b/i.test(f.label))?.value ||
    (serviceType ? serviceType.replace(/^Form Submission:\s*/i, "").trim() : "") ||
    "Photography Inquiry";

  const resolvedDate = explicitData?.eventDate || parsed.eventDate || "TBD";
  const resolvedCoverage = explicitData?.coverage || parsed.duration || "TBD";
  const resolvedVenue = explicitData?.venue || parsed.venue || "TBD";

  const resolvedNotes =
    explicitData?.notes ??
    parsed.fields.find((f) => NOTES_LABEL_PATTERN.test(f.label))?.value;

  // Build secondary contact, referral & style config details for collapsible section
  const secondaryMap = new Map<string, string>();
  if (explicitData?.secondaryDetails) {
    explicitData.secondaryDetails.forEach((d) => {
      if (d.value) secondaryMap.set(d.label, d.value);
    });
  } else {
    if (clientName) secondaryMap.set("Full Name", clientName);
    if (clientEmail) secondaryMap.set("Email", clientEmail);
    if (clientPhone) secondaryMap.set("Phone", clientPhone);

    parsed.fields.forEach((f) => {
      if (!f.value || CORE_LABEL_PATTERN.test(f.label)) return;
      const cleanVal = stripHtmlAndEntities(f.value, true);
      if (cleanVal && !secondaryMap.has(f.label)) {
        secondaryMap.set(f.label, cleanVal);
      }
    });
  }

  const secondaryDetails = Array.from(secondaryMap.entries()).map(([label, value]) => ({
    label,
    value,
  }));

  const formattedTime = formatEditorialTimestamp(timestamp);

  return (
    <article
      aria-label="Initial inquiry summary"
      className="w-full max-w-[560px] rounded-2xl bg-[#FAF9F6] border border-[#E6E3DC] shadow-[0_1px_2px_rgba(28,29,34,0.03)] overflow-hidden font-sans"
    >
      {/* Card Header */}
      <div className="px-5 py-3.5 border-b border-[#E6E3DC]/80 flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white border border-[#E6E3DC] text-[11px] font-medium uppercase tracking-[0.06em] text-[#1C1D22]">
          <Sparkles size={11} className="text-[#6B6E76]" aria-hidden="true" />
          {badgeLabel}
        </span>
        {formattedTime && (
          <time className="text-xs text-[#7C7F87] tabular-nums">{formattedTime}</time>
        )}
      </div>

      {/* Core Shoot Parameters — 2-Column Editorial Grid */}
      <div className="px-5 py-4 sm:py-5">
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-3.5 m-0">
          <div>
            <dt className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#7C7F87]">
              Service
            </dt>
            <dd className="text-sm font-medium text-[#1C1D22] mt-1 m-0 break-words">
              {resolvedService}
            </dd>
          </div>

          <div>
            <dt className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#7C7F87]">
              Event Date
            </dt>
            <dd className="text-sm font-medium text-[#1C1D22] mt-1 m-0">
              {resolvedDate}
            </dd>
          </div>

          <div>
            <dt className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#7C7F87]">
              Coverage
            </dt>
            <dd className="text-sm font-medium text-[#1C1D22] mt-1 m-0">
              {resolvedCoverage}
            </dd>
          </div>

          <div>
            <dt className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#7C7F87]">
              Venue
            </dt>
            <dd className="text-sm font-medium text-[#1C1D22] mt-1 m-0 break-words">
              {resolvedVenue}
            </dd>
          </div>
        </dl>

        {/* Notes / Additional Details */}
        {resolvedNotes && (
          <div className="mt-4 pt-4 border-t border-[#E6E3DC]/80">
            <div className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#7C7F87] mb-1">
              Notes &amp; Additional Details
            </div>
            <p className="text-sm text-[#1C1D22] leading-relaxed m-0 whitespace-pre-wrap break-words">
              {resolvedNotes}
            </p>
          </div>
        )}
      </div>

      {/* Collapsible Secondary Contact, Referral & Style Metadata */}
      {secondaryDetails.length > 0 && (
        <details className="group border-t border-[#E6E3DC]/80 bg-[#F5F3EE]/60">
          <summary className="list-none cursor-pointer px-5 py-3 flex items-center justify-between gap-2 text-xs font-medium text-[#6B6E76] hover:text-[#1C1D22] transition-colors select-none">
            <span>View contact &amp; referral details</span>
            <ChevronDown
              size={15}
              className="text-[#7C7F87] transition-transform duration-200 group-open:rotate-180 shrink-0"
              aria-hidden="true"
            />
          </summary>

          <dl className="px-5 pb-4 pt-1 grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-3 border-t border-[#E6E3DC]/60 m-0">
            {secondaryDetails.map((item) => (
              <div
                key={item.label}
                className={item.value.length > 48 ? "sm:col-span-2" : ""}
              >
                <dt className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#7C7F87]">
                  {item.label}
                </dt>
                <dd className="text-xs font-medium text-[#1C1D22] mt-0.5 m-0 break-words">
                  {item.value}
                </dd>
              </div>
            ))}
          </dl>
        </details>
      )}
    </article>
  );
}
