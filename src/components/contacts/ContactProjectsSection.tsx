"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Plus,
  MoreHorizontal,
  Calendar,
  MapPin,
  Clock,
  DollarSign,
  Edit2,
  FileSignature,
  CheckSquare,
  Trash2,
  ExternalLink,
  Copy,
} from "lucide-react";
import { extractProjectMetadata } from "@/lib/contact-inquiry-parser";
import { slugifyName } from "@/lib/slugify";
import { ContactCommunicationItem } from "./LeadInquiryBriefCard";

export interface ContactInquiryItem {
  Inquiry_ID: number;
  Service_Type: string;
  Pipeline_Stage: string;
  Event_Date?: string | null;
  Estimated_Value?: number | null;
  Package_ID?: number | null;
  Questionnaire_Data?: Record<string, any> | null;
}

interface ContactProjectsSectionProps {
  contactName: string;
  contactLeadSource?: string | null;
  inquiries: ContactInquiryItem[];
  communications: ContactCommunicationItem[];
  onAddProject: () => void;
  onSelectProject: (inq: ContactInquiryItem, openEdit?: boolean) => void;
  onCreateProposalForProject: (inq: ContactInquiryItem) => void;
  onOpenDeliverablesTab: () => void;
  onDeleteProject: (inq: ContactInquiryItem) => void;
  onCopyPortalLink?: (inq: ContactInquiryItem) => void;
}

function getStageBadgeStyle(stage?: string | null): {
  bg: string;
  text: string;
  dot: string;
} {
  const lower = (stage || "").toLowerCase();
  if (lower.includes("booked") || lower.includes("won")) {
    return {
      bg: "bg-emerald-50 border-emerald-200/80",
      text: "text-emerald-700",
      dot: "bg-emerald-500",
    };
  }
  if (lower.includes("proposal")) {
    return {
      bg: "bg-sky-50 border-sky-200/80",
      text: "text-sky-700",
      dot: "bg-sky-500",
    };
  }
  if (lower.includes("consultation") || lower.includes("discovery")) {
    return {
      bg: "bg-violet-50 border-violet-200/80",
      text: "text-violet-700",
      dot: "bg-violet-500",
    };
  }
  if (lower.includes("lost") || lower.includes("archived")) {
    return {
      bg: "bg-slate-100 border-slate-200",
      text: "text-slate-600",
      dot: "bg-slate-400",
    };
  }
  // Default (New Inquiry)
  return {
    bg: "bg-[#fff8f0] border-amber-200/70",
    text: "text-[#d97706]",
    dot: "bg-[#d97706]",
  };
}

export default function ContactProjectsSection({
  contactName,
  contactLeadSource,
  inquiries,
  communications,
  onAddProject,
  onSelectProject,
  onCreateProposalForProject,
  onOpenDeliverablesTab,
  onDeleteProject,
  onCopyPortalLink,
}: ContactProjectsSectionProps) {
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (openMenuId === null) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(e.target as Node)
      ) {
        setOpenMenuId(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenMenuId(null);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [openMenuId]);

  const firstName = (contactName || "Client").split(" ")[0];

  return (
    <section aria-labelledby="contact-projects-heading" className="min-w-0">
      <div className="flex items-center justify-between border-b border-[#f0efe9] pb-3 mb-3">
        <div className="flex items-center gap-2">
          <h2
            id="contact-projects-heading"
            className="text-base font-semibold text-slate-900 m-0"
          >
            Projects
          </h2>
          {inquiries.length > 0 && (
            <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-slate-100 text-[11px] font-semibold text-slate-600 tabular-nums">
              {inquiries.length}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onAddProject}
          className="inline-flex items-center justify-center w-7 h-7 rounded-md text-[#4da685] hover:bg-emerald-50 bg-transparent border-0 cursor-pointer transition-colors"
          title="New Project"
          aria-label="Add new project"
        >
          <Plus size={18} />
        </button>
      </div>

      {inquiries.length > 0 ? (
        <div className="divide-y divide-[#f0efe9] rounded-xl border border-[#f0efe9] bg-white">
          {inquiries.map((inq) => {
            const meta = extractProjectMetadata(
              inq,
              communications,
              contactLeadSource
            );
            const stageStyle = getStageBadgeStyle(inq.Pipeline_Stage);
            const formattedValue =
              inq.Estimated_Value && Number(inq.Estimated_Value) > 0
                ? new Intl.NumberFormat("en-US", {
                    style: "currency",
                    currency: "USD",
                    maximumFractionDigits: 0,
                  }).format(Number(inq.Estimated_Value))
                : null;
            const isMenuOpen = openMenuId === inq.Inquiry_ID;

            return (
              <div
                key={inq.Inquiry_ID}
                onClick={() => onSelectProject(inq, false)}
                className="group relative flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5 hover:bg-[#fafaf8] transition-colors cursor-pointer first:rounded-t-xl last:rounded-b-xl min-w-0"
              >
                {/* Left: Project Name + At-a-Glance Metadata */}
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="text-sm font-semibold text-slate-900 group-hover:text-[#2b7a5e] transition-colors break-words">
                    {firstName}&apos;s Project - {inq.Service_Type || "Photography"}
                  </div>

                  {(meta.eventDate || meta.venue || meta.coverage || formattedValue) && (
                    <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs text-slate-500">
                      {meta.eventDate && (
                        <span className="inline-flex items-center gap-1 min-w-0">
                          <Calendar
                            size={12}
                            className="text-slate-400 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{meta.eventDate}</span>
                        </span>
                      )}
                      {meta.venue && (
                        <span className="inline-flex items-center gap-1 min-w-0 max-w-full">
                          <MapPin
                            size={12}
                            className="text-slate-400 shrink-0"
                            aria-hidden="true"
                          />
                          <span className="truncate max-w-[220px]">
                            {meta.venue}
                          </span>
                        </span>
                      )}
                      {meta.coverage && (
                        <span className="inline-flex items-center gap-1">
                          <Clock
                            size={12}
                            className="text-slate-400 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{meta.coverage}</span>
                        </span>
                      )}
                      {formattedValue && (
                        <span className="inline-flex items-center gap-0.5 font-medium text-slate-700">
                          <DollarSign
                            size={12}
                            className="text-[#4da685] shrink-0"
                            aria-hidden="true"
                          />
                          <span>{formattedValue.replace(/^\$/, "")}</span>
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Right: Portal Link + Pipeline Stage Pill + Actions Menu */}
                <div
                  className="flex flex-wrap items-center justify-between sm:justify-end gap-2 shrink-0"
                  ref={isMenuOpen ? menuContainerRef : undefined}
                >
                  <a
                    href={`/portal/${slugifyName(contactName || "client")}-${inq.Inquiry_ID}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#e8f5f0] hover:bg-[#d5ece3] text-[#2f7d61] text-[11px] font-bold no-underline transition-colors"
                    title="Open Client Portal"
                  >
                    <ExternalLink size={12} aria-hidden="true" />
                    <span>Portal</span>
                  </a>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider border ${stageStyle.bg} ${stageStyle.text}`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${stageStyle.dot}`}
                      aria-hidden="true"
                    />
                    {(inq.Pipeline_Stage || "NEW INQUIRY").toUpperCase()}
                  </span>

                  <div className="relative">
                    <button
                      type="button"
                      aria-label={`Project actions for ${inq.Service_Type}`}
                      aria-haspopup="menu"
                      aria-expanded={isMenuOpen}
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenMenuId(isMenuOpen ? null : inq.Inquiry_ID);
                      }}
                      className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 bg-transparent border-0 cursor-pointer transition-colors"
                    >
                      <MoreHorizontal size={17} />
                    </button>

                    {isMenuOpen && (
                      <div
                        role="menu"
                        onClick={(e) => e.stopPropagation()}
                        className="absolute right-0 mt-1.5 w-48 rounded-lg bg-white border border-[#eae8e1] shadow-lg py-1 z-30"
                      >
                        <a
                          href={`/portal/${slugifyName(contactName || "client")}-${inq.Inquiry_ID}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          role="menuitem"
                          onClick={() => setOpenMenuId(null)}
                          className="w-full flex items-center gap-2 px-3 py-2 text-left text-xs font-medium text-[#2f7d61] hover:bg-emerald-50/70 no-underline"
                        >
                          <ExternalLink size={13} />
                          Open Client Portal
                        </a>
                        {onCopyPortalLink && (
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setOpenMenuId(null);
                              onCopyPortalLink(inq);
                            }}
                            className="w-full flex items-center gap-2 px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 bg-transparent border-0 cursor-pointer"
                          >
                            <Copy size={13} className="text-slate-400" />
                            Copy Portal Link &amp; PIN
                          </button>
                        )}
                        <div className="my-1 border-t border-slate-100" />
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setOpenMenuId(null);
                            onSelectProject(inq, true);
                          }}
                          className="w-full flex items-center gap-2 px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 bg-transparent border-0 cursor-pointer"
                        >
                          <Edit2 size={13} className="text-slate-400" />
                          Edit Project
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setOpenMenuId(null);
                            onCreateProposalForProject(inq);
                          }}
                          className="w-full flex items-center gap-2 px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 bg-transparent border-0 cursor-pointer"
                        >
                          <FileSignature size={13} className="text-[#4da685]" />
                          Create Proposal
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setOpenMenuId(null);
                            onOpenDeliverablesTab();
                          }}
                          className="w-full flex items-center gap-2 px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 bg-transparent border-0 cursor-pointer"
                        >
                          <CheckSquare size={13} className="text-slate-400" />
                          Deliverables
                        </button>
                        <div className="my-1 border-t border-slate-100" />
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setOpenMenuId(null);
                            onDeleteProject(inq);
                          }}
                          className="w-full flex items-center gap-2 px-3 py-2 text-left text-xs font-medium text-red-600 hover:bg-red-50 bg-transparent border-0 cursor-pointer"
                        >
                          <Trash2 size={13} />
                          Delete Project
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-[#e5e3db] bg-[#fafaf8] px-4 py-6 text-center">
          <p className="text-sm text-slate-400 m-0">
            No projects linked to this contact yet.
          </p>
        </div>
      )}
    </section>
  );
}
