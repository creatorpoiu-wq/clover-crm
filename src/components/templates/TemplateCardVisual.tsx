"use client";

import { FileSignature, FileText, Mail } from "lucide-react";

const GENERIC_STOCK_IMAGES = new Set([
  "/templates/email.png",
  "/templates/contract.png",
  "/templates/invoice.png",
]);

function stripHtmlToSnippet(raw?: string | null, maxLen = 150): string {
  if (!raw) return "";
  const text = raw
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen).trim()}…`;
}

interface TemplateCardVisualProps {
  type: "email" | "contract" | "invoice";
  title: string;
  subject?: string | null;
  bodyOrContent?: string | null;
  image?: string | null;
  compact?: boolean;
}

export default function TemplateCardVisual({
  type,
  title,
  subject,
  bodyOrContent,
  image,
  compact = false,
}: TemplateCardVisualProps) {
  const hasCustomArtwork = Boolean(
    image && !GENERIC_STOCK_IMAGES.has(image.trim())
  );
  const snippet = stripHtmlToSnippet(bodyOrContent, compact ? 105 : 145);

  if (hasCustomArtwork && image) {
    return (
      <div
        className={`relative w-full overflow-hidden bg-slate-100 ${
          compact ? "h-36" : "h-44"
        }`}
      >
        <img
          src={image}
          alt={title}
          loading="lazy"
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  if (type === "email") {
    return (
      <div
        className={`relative w-full overflow-hidden bg-gradient-to-br from-teal-50/90 via-emerald-50/40 to-slate-50 border-b border-slate-200/80 p-3.5 flex flex-col justify-between ${
          compact ? "h-36" : "h-44"
        }`}
      >
        <div className="bg-white rounded-xl border border-teal-200/70 shadow-xs p-3 flex-1 flex flex-col overflow-hidden">
          <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-slate-100">
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-teal-700">
              <Mail size={11} /> Email
            </span>
            <div className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-teal-300" />
              <span className="w-1.5 h-1.5 rounded-full bg-slate-200" />
            </div>
          </div>

          <p className="text-[11px] font-bold text-slate-900 truncate m-0 mb-1">
            {subject?.trim() || title}
          </p>
          <p className="text-[11px] text-slate-500 leading-relaxed line-clamp-3 m-0">
            {snippet || "Reusable email template with studio branding and client variables."}
          </p>
        </div>
      </div>
    );
  }

  if (type === "contract") {
    return (
      <div
        className={`relative w-full overflow-hidden bg-gradient-to-br from-indigo-50/80 via-slate-50 to-violet-50/40 border-b border-slate-200/80 p-3.5 flex flex-col ${
          compact ? "h-36" : "h-44"
        }`}
      >
        <div className="bg-white rounded-xl border border-indigo-200/70 shadow-xs p-3 flex-1 flex flex-col justify-between overflow-hidden">
          <div>
            <div className="flex items-center justify-between gap-2 pb-1.5 mb-2 border-b border-slate-100">
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                <FileSignature size={11} /> Agreement
              </span>
              <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                Smart File
              </span>
            </div>
            <p className="text-[11px] text-slate-600 leading-relaxed line-clamp-3 m-0 font-serif">
              {snippet || "Legal agreement clauses with digital e-signature fields."}
            </p>
          </div>

          <div className="pt-2 mt-2 border-t border-dashed border-slate-200 flex items-center justify-between">
            <div className="w-16 h-1.5 rounded-full bg-indigo-100" />
            <div className="w-12 h-1.5 rounded-full bg-slate-200" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative w-full overflow-hidden bg-gradient-to-br from-amber-50/80 via-stone-50 to-orange-50/40 border-b border-slate-200/80 p-3.5 flex flex-col ${
        compact ? "h-36" : "h-44"
      }`}
    >
      <div className="bg-white rounded-xl border border-amber-200/70 shadow-xs p-3 flex-1 flex flex-col justify-between overflow-hidden">
        <div>
          <div className="flex items-center justify-between gap-2 pb-1.5 mb-2 border-b border-slate-100">
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-800">
              <FileText size={11} /> Invoice
            </span>
            <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 text-[9px] font-extrabold tracking-wider uppercase">
              Billing
            </span>
          </div>
          <p className="text-[11px] text-slate-500 leading-relaxed line-clamp-2 m-0">
            {snippet || "Itemized client billing statement and retainer schedule."}
          </p>
        </div>

        <div className="space-y-1.5 pt-2 border-t border-slate-100">
          <div className="flex items-center justify-between">
            <span className="w-20 h-1.5 rounded-full bg-slate-200" />
            <span className="w-10 h-1.5 rounded-full bg-amber-200" />
          </div>
          <div className="flex items-center justify-between">
            <span className="w-14 h-1.5 rounded-full bg-slate-100" />
            <span className="w-12 h-2 rounded-full bg-teal-600/70" />
          </div>
        </div>
      </div>
    </div>
  );
}
