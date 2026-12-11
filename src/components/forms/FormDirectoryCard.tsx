"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Check,
  Code,
  Edit2,
  ExternalLink,
  Inbox,
  Link2,
  Mail,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import type { DashboardFormSummary } from "@/lib/form-templates";

interface FormDirectoryCardProps {
  form: DashboardFormSummary;
  hostUrl: string;
  onOpenEmbedModal: (formId: string) => void;
  onCopyEmbed: (formId: string) => void;
  onEdit: (formId: string) => void;
  onDelete: (formId: string) => void;
}

export default function FormDirectoryCard({
  form,
  hostUrl,
  onOpenEmbedModal,
  onCopyEmbed,
  onEdit,
  onDelete,
}: FormDirectoryCardProps) {
  const [copiedEmbed, setCopiedEmbed] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const directUrl = `${hostUrl}/embed/form/${form.id}`;
  const fieldCount = form.field_count ?? 0;
  const submissionCount = form.submission_count ?? 0;
  const isActive = fieldCount > 0;
  const structuredTags = form.structured_field_labels || [];

  const handleQuickCopyEmbed = () => {
    onCopyEmbed(form.id);
    setCopiedEmbed(true);
    setTimeout(() => setCopiedEmbed(false), 2000);
  };

  const handleCopyDirectLink = () => {
    navigator.clipboard.writeText(directUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  return (
    <article className="crm-card overflow-hidden flex flex-col hover:border-slate-300 transition-all">
      {/* Accent Header Bar */}
      <div
        className="h-1.5 w-full"
        style={{ backgroundColor: form.theme_color || "#0f172a" }}
      />

      <div className="p-5 flex flex-col flex-1">
        {/* Title & Status */}
        <div className="flex items-start justify-between gap-2.5 mb-2">
          <div className="min-w-0">
            <h3 className="text-base font-extrabold text-slate-900 truncate m-0">
              {form.title}
            </h3>
            <p className="text-xs text-slate-500 mt-1 line-clamp-2 min-h-[32px] m-0">
              {form.description || "Embeddable lead capture form for your website."}
            </p>
          </div>

          <span
            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold shrink-0 border ${
              isActive
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : "bg-amber-50 text-amber-800 border-amber-200"
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                isActive ? "bg-emerald-500" : "bg-amber-500"
              }`}
            />
            {isActive ? "Active" : "Draft"}
          </span>
        </div>

        {/* Metadata Metrics Row */}
        <div className="flex flex-wrap items-center gap-1.5 my-3">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-bold tabular-nums">
            <Inbox size={12} className="text-teal-700" />
            {submissionCount} {submissionCount === 1 ? "submission" : "submissions"}
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-semibold tabular-nums">
            {fieldCount} {fieldCount === 1 ? "field" : "fields"}
          </span>
          {form.has_auto_reply && (
            <span
              title="Custom auto-reply email configured"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-teal-50 text-teal-700 text-[11px] font-semibold"
            >
              <Mail size={11} /> Auto-Reply
            </span>
          )}
        </div>

        {/* Parsed Photography Inquiry Fields Indicator */}
        {structuredTags.length > 0 && (
          <div className="flex flex-wrap items-center gap-1 mb-4">
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-1">
              <Sparkles size={10} className="text-teal-600" /> Maps:
            </span>
            {structuredTags.map((tag) => (
              <span
                key={tag}
                className="px-1.5 py-0.5 rounded bg-slate-50 border border-slate-200/80 text-[10px] font-semibold text-slate-600"
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        {/* Primary Action Buttons */}
        <div className="mt-auto pt-3.5 border-t border-slate-100 space-y-2.5">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleQuickCopyEmbed}
              className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                copiedEmbed
                  ? "bg-emerald-50 border-emerald-300 text-emerald-700"
                  : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
              }`}
            >
              {copiedEmbed ? <Check size={13} /> : <Code size={13} />}
              {copiedEmbed ? "Embed Copied" : "Copy Embed"}
            </button>

            <button
              type="button"
              onClick={handleCopyDirectLink}
              className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                copiedLink
                  ? "bg-emerald-50 border-emerald-300 text-emerald-700"
                  : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
              }`}
            >
              {copiedLink ? <Check size={13} /> : <Link2 size={13} />}
              {copiedLink ? "Link Copied" : "Direct Link"}
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <a
              href={directUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors"
            >
              <ExternalLink size={13} /> Preview
            </a>

            <button
              type="button"
              onClick={() => onEdit(form.id)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-teal-700 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <Edit2 size={13} /> Edit
            </button>

            <button
              type="button"
              onClick={() => onOpenEmbedModal(form.id)}
              title="View full embed snippet"
              aria-label="View embed snippet"
              className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 inline-flex items-center justify-center cursor-pointer shrink-0"
            >
              <Code size={14} />
            </button>

            <button
              type="button"
              onClick={() => onDelete(form.id)}
              title="Delete form"
              aria-label="Delete form"
              className="w-8 h-8 rounded-lg border border-red-200 bg-red-50/70 hover:bg-red-600 text-red-600 hover:text-white inline-flex items-center justify-center cursor-pointer transition-colors shrink-0"
            >
              <Trash2 size={14} />
            </button>
          </div>

          {/* Connected Workflow Links */}
          <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px] text-slate-500 font-semibold">
            <Link
              href="/dashboard/hub"
              className="inline-flex items-center gap-1 hover:text-teal-700 transition-colors"
            >
              <Inbox size={11} /> Inbox Threads
            </Link>
            <Link
              href="/dashboard/contacts"
              className="inline-flex items-center gap-1 hover:text-teal-700 transition-colors"
            >
              <Users size={11} /> Captured Leads
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
