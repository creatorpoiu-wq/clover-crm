"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Mail,
  Phone,
  Calendar,
  MapPin,
  Clock,
  Tag,
  FileSignature,
  Receipt,
  FolderKanban,
  User,
  Lock,
  Check,
  Copy,
  X,
  DollarSign,
  ExternalLink,
} from "lucide-react";
import { slugifyName } from "@/lib/slugify";
import {
  HubInquiry,
  getServiceBadgeStyle,
} from "@/lib/hub-utils";
import { parseInquiryMessage } from "@/utils/inquiryParser";

interface HubContextPanelProps {
  inquiry: HubInquiry;
  messages: any[];
  onClose: () => void;
}

export default function HubContextPanel({
  inquiry,
  messages,
  onClose,
}: HubContextPanelProps) {
  const [copiedPin, setCopiedPin] = useState(false);

  // Combine latest message + any form submission message + Questionnaire_Data for clean deduplicated metadata
  const meta = useMemo(() => {
    const formMsg = messages.find((m) =>
      /submitted form\s*:|form submission data\s*:|location\s*\/?\s*venue\s*:/i.test(m.Message || "")
    );
    const parsed = parseInquiryMessage(formMsg?.Message || inquiry.Message, {
      questionnaireData: inquiry.Questionnaire_Data,
      fallbackService: inquiry.Service_Type,
      fallbackEventDate: inquiry.Event_Date,
      fallbackLeadSource: inquiry.Lead_Source,
    });
    return {
      eventDate: parsed.eventDateFormatted,
      venue: parsed.venue,
      duration: parsed.coverageDuration,
      leadSource: parsed.referralSource || inquiry.Lead_Source,
    };
  }, [inquiry, messages]);

  const serviceBadge = getServiceBadgeStyle(inquiry.Service_Type);

  const formattedValue =
    inquiry.Estimated_Value && Number(inquiry.Estimated_Value) > 0
      ? new Intl.NumberFormat("en-US", {
          style: "currency",
          currency: "USD",
          maximumFractionDigits: 0,
        }).format(Number(inquiry.Estimated_Value))
      : null;

  return (
    <aside className="w-full xl:w-[272px] shrink-0 border-t xl:border-t-0 xl:border-l border-slate-200 bg-white flex flex-col min-h-0 overflow-y-auto">
      {/* Panel Header */}
      <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between shrink-0">
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
          Client &amp; Event Context
        </span>
        <button
          type="button"
          aria-label="Close context panel"
          onClick={onClose}
          className="xl:hidden w-7 h-7 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 bg-transparent border-0 cursor-pointer"
        >
          <X size={15} />
        </button>
      </div>

      <div className="p-4 space-y-5 flex-1">
        {/* Client Contact Summary */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-full bg-slate-900 text-white text-sm font-bold flex items-center justify-center shrink-0">
              {(inquiry.Contact_Name || "?").charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-slate-900 truncate">
                {inquiry.Contact_Name || "Unknown Client"}
              </div>
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border mt-0.5 ${serviceBadge.className}`}
              >
                {serviceBadge.label}
              </span>
            </div>
          </div>

          <div className="space-y-1.5 pt-1">
            {inquiry.Email && (
              <a
                href={`mailto:${inquiry.Email}`}
                className="flex items-center gap-2 text-xs text-slate-600 hover:text-teal-700 transition-colors min-w-0"
              >
                <Mail size={13} className="text-slate-400 shrink-0" />
                <span className="truncate">{inquiry.Email}</span>
              </a>
            )}
            {inquiry.Phone && (
              <a
                href={`tel:${inquiry.Phone}`}
                className="flex items-center gap-2 text-xs text-slate-600 hover:text-teal-700 transition-colors"
              >
                <Phone size={13} className="text-slate-400 shrink-0" />
                <span>{inquiry.Phone}</span>
              </a>
            )}
          </div>
        </div>

        {/* Event Details Grid */}
        <div className="pt-4 border-t border-slate-100 space-y-3">
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
            Event Details
          </div>

          <div className="space-y-2.5">
            <div className="flex items-start gap-2.5">
              <Calendar size={14} className="text-teal-700 mt-0.5 shrink-0" />
              <div className="min-w-0">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Event Date
                </div>
                <div className="text-xs font-semibold text-slate-900">
                  {meta.eventDate || "Not specified"}
                </div>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <MapPin size={14} className="text-teal-700 mt-0.5 shrink-0" />
              <div className="min-w-0">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Venue
                </div>
                <div className="text-xs font-semibold text-slate-900 break-words">
                  {meta.venue || "Not specified"}
                </div>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Clock size={14} className="text-teal-700 mt-0.5 shrink-0" />
              <div className="min-w-0">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Coverage Duration
                </div>
                <div className="text-xs font-semibold text-slate-900">
                  {meta.duration || "Not specified"}
                </div>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Tag size={14} className="text-teal-700 mt-0.5 shrink-0" />
              <div className="min-w-0">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Lead Source
                </div>
                <div className="text-xs font-semibold text-slate-900 break-words">
                  {meta.leadSource || "Direct"}
                </div>
              </div>
            </div>

            {(inquiry.Pipeline_Stage || formattedValue) && (
              <div className="flex items-start gap-2.5">
                <DollarSign size={14} className="text-teal-700 mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Stage &amp; Value
                  </div>
                  <div className="text-xs font-semibold text-slate-900">
                    {inquiry.Pipeline_Stage || "New Inquiry"}
                    {formattedValue ? ` • ${formattedValue}` : ""}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Client Portal Access & PIN */}
        {(() => {
          const portalHref = `/portal/${slugifyName(inquiry.Contact_Name || "client")}-${inquiry.Inquiry_ID}`;
          return (
            <div className="p-3 rounded-xl bg-teal-50/50 border border-teal-200/80 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-teal-800">
                    <Lock size={10} /> Client Portal
                  </div>
                  <div className="font-mono text-sm font-extrabold tracking-[0.2em] text-slate-900 mt-0.5">
                    {inquiry.Portal_Pin || "Auto on open"}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const fullUrl =
                      typeof window !== "undefined"
                        ? `${window.location.origin}${portalHref}`
                        : portalHref;
                    const text = inquiry.Portal_Pin
                      ? `Client Portal: ${fullUrl}\nAccess PIN: ${inquiry.Portal_Pin}`
                      : fullUrl;
                    navigator.clipboard.writeText(text);
                    setCopiedPin(true);
                    setTimeout(() => setCopiedPin(false), 1800);
                  }}
                  className="px-2 py-1 rounded-md bg-white border border-teal-200 hover:border-teal-400 text-[11px] font-semibold text-teal-800 inline-flex items-center gap-1 cursor-pointer"
                >
                  {copiedPin ? <Check size={11} className="text-emerald-600" /> : <Copy size={11} />}
                  {copiedPin ? "Copied" : inquiry.Portal_Pin ? "Copy Link & PIN" : "Copy Link"}
                </button>
              </div>
              <a
                href={portalHref}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold transition-colors no-underline"
              >
                <ExternalLink size={12} /> Open Client Portal
              </a>
            </div>
          );
        })()}

        {/* Quick Actions */}
        <div className="pt-4 border-t border-slate-100 space-y-2">
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mb-2">
            Quick Actions
          </div>

          <Link
            href="/dashboard/proposals"
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold transition-colors"
          >
            <FileSignature size={14} /> Create Proposal
          </Link>

          <Link
            href="/dashboard/finance"
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 text-xs font-semibold transition-colors"
          >
            <Receipt size={14} className="text-slate-500" /> Create Invoice
          </Link>

          <Link
            href="/dashboard/pipeline"
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 text-xs font-semibold transition-colors"
          >
            <FolderKanban size={14} className="text-slate-500" /> Open Project
          </Link>

          {inquiry.Contact_ID && (
            <Link
              href={`/dashboard/contacts/${inquiry.Contact_ID}`}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-600 border border-slate-200 text-xs font-semibold transition-colors"
            >
              <User size={14} className="text-slate-400" /> View Contact Profile
            </Link>
          )}
        </div>
      </div>
    </aside>
  );
}
