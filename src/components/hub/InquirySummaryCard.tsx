"use client";

import React, { useState } from "react";
import {
  Calendar,
  Clock,
  ClipboardList,
  Code2,
  Compass,
  DollarSign,
  FileText,
  MapPin,
  Users,
} from "lucide-react";
import { getServiceBadgeStyle } from "@/lib/hub-utils";
import { ParsedInquiryMessage } from "@/utils/inquiryParser";

interface InquirySummaryCardProps {
  parsed: ParsedInquiryMessage;
  sender?: string;
  timestamp?: string;
}

export default function InquirySummaryCard({
  parsed,
  sender,
  timestamp,
}: InquirySummaryCardProps) {
  const [showRaw, setShowRaw] = useState(false);

  const serviceBadge = parsed.service ? getServiceBadgeStyle(parsed.service) : null;

  const metaItems: Array<{
    label: string;
    value: string;
    subvalue?: string;
    icon: React.ReactNode;
  }> = [];

  if (parsed.eventDateFormatted) {
    const showSubRaw =
      parsed.eventDateRaw &&
      parsed.eventDateRaw.toLowerCase() !== parsed.eventDateFormatted.toLowerCase();
    metaItems.push({
      label: "Event Date",
      value: parsed.eventDateFormatted,
      subvalue: showSubRaw ? parsed.eventDateRaw : undefined,
      icon: <Calendar size={13} className="text-teal-700 shrink-0" />,
    });
  }

  if (parsed.venue) {
    metaItems.push({
      label: "Location / Venue",
      value: parsed.venue,
      icon: <MapPin size={13} className="text-teal-700 shrink-0" />,
    });
  }

  if (parsed.coverageDuration) {
    metaItems.push({
      label: "Coverage Duration",
      value: parsed.coverageDuration,
      icon: <Clock size={13} className="text-teal-700 shrink-0" />,
    });
  }

  if (parsed.referralSource) {
    metaItems.push({
      label: "How Did You Hear About Us?",
      value: parsed.referralSource,
      icon: <Compass size={13} className="text-teal-700 shrink-0" />,
    });
  }

  if (parsed.budget) {
    metaItems.push({
      label: "Budget",
      value: parsed.budget,
      icon: <DollarSign size={13} className="text-teal-700 shrink-0" />,
    });
  }

  if (parsed.guestCount) {
    metaItems.push({
      label: "Guest Count",
      value: parsed.guestCount,
      icon: <Users size={13} className="text-teal-700 shrink-0" />,
    });
  }

  const hasStructuredContent =
    metaItems.length > 0 ||
    Boolean(parsed.additionalDetails) ||
    parsed.extraFields.length > 0;

  return (
    <div className="flex flex-col items-start w-full min-w-0">
      <div className="w-full max-w-full sm:max-w-[580px] rounded-2xl border border-[#E6E3DC] bg-white shadow-2xs overflow-hidden">
        {/* Card Header */}
        <div className="px-4 py-3 bg-[#FAF9F6] border-b border-[#E6E3DC] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-teal-50 text-teal-800 border border-teal-200/80">
              <ClipboardList size={12} className="text-teal-700 shrink-0" />
              <span className="truncate max-w-[180px]">{parsed.sourceBadge}</span>
            </span>

            {serviceBadge && (
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${serviceBadge.className}`}
              >
                {serviceBadge.label}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {timestamp && (
              <span className="text-[11px] font-medium text-[#7C7F87]">{timestamp}</span>
            )}
            <button
              type="button"
              onClick={() => setShowRaw((prev) => !prev)}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-[#E6E3DC] bg-white hover:bg-slate-50 text-[11px] font-semibold text-[#6B6E76] hover:text-[#1C1D22] transition-colors cursor-pointer"
            >
              {showRaw ? <FileText size={11} /> : <Code2 size={11} />}
              <span>{showRaw ? "Formatted" : "View raw"}</span>
            </button>
          </div>
        </div>

        {/* Body */}
        {showRaw ? (
          <div className="p-4 bg-[#FAF9F6]/60">
            <div className="text-[10px] font-bold uppercase tracking-[0.06em] text-[#7C7F87] mb-1.5">
              Raw Submission Payload {sender ? `• ${sender}` : ""}
            </div>
            <pre className="m-0 text-xs font-mono text-[#1C1D22] whitespace-pre-wrap break-words leading-relaxed bg-white border border-[#E6E3DC] rounded-xl p-3 max-h-72 overflow-y-auto">
              {parsed.rawText || "(Empty payload)"}
            </pre>
          </div>
        ) : (
          <div className="p-4 space-y-4">
            {/* Core Metadata Grid */}
            {metaItems.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-3.5">
                {metaItems.map((item) => (
                  <div key={item.label} className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#7C7F87]">
                      {item.icon}
                      <span className="truncate">{item.label}</span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-baseline gap-1.5">
                      <span className="text-sm font-medium text-[#1C1D22] break-words">
                        {item.value}
                      </span>
                      {item.subvalue && (
                        <span className="text-[11px] text-[#7C7F87] font-mono">
                          ({item.subvalue})
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Distinct Additional Details / Notes Callout */}
            {parsed.additionalDetails && (
              <div className="rounded-xl border border-[#E6E3DC] bg-[#FAF9F6] px-3.5 py-3">
                <div className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#7C7F87] mb-1">
                  Additional Details
                </div>
                <p className="m-0 text-xs sm:text-sm text-[#1C1D22] whitespace-pre-wrap break-words leading-relaxed">
                  {parsed.additionalDetails}
                </p>
              </div>
            )}

            {/* Any Extra Non-Internal Submitted Fields */}
            {parsed.extraFields.length > 0 && (
              <div className="pt-3 border-t border-[#ECE9E2] grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-3">
                {parsed.extraFields.map((field) => (
                  <div
                    key={field.key}
                    className={`min-w-0 ${field.value.length > 70 ? "sm:col-span-2" : ""}`}
                  >
                    <div className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#7C7F87]">
                      {field.label}
                    </div>
                    <div className="mt-0.5 text-xs sm:text-sm text-[#1C1D22] whitespace-pre-wrap break-words leading-relaxed">
                      {field.value}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Graceful fallback when a form had no recognized fields */}
            {!hasStructuredContent && (
              <div className="text-xs sm:text-sm text-[#1C1D22] whitespace-pre-wrap break-words leading-relaxed">
                {parsed.rawText}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
