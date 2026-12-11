"use client";

import {
  Copy,
  Edit2,
  Eye,
  FileSignature,
  FileText,
  Mail,
  MoreVertical,
  Send,
  Trash2,
} from "lucide-react";
import TemplateCardVisual from "./TemplateCardVisual";

export interface TemplateGalleryItem {
  id: number;
  type: "email" | "contract" | "invoice";
  title: string;
  subtitle: string;
  image: string;
  original: any;
  date: Date | null;
}

interface TemplateGalleryCardProps {
  item: TemplateGalleryItem;
  isMenuOpen: boolean;
  isConfirmingDelete: boolean;
  isDuplicating: boolean;
  onToggleMenu: (uid: string) => void;
  onEdit: (item: TemplateGalleryItem) => void;
  onPreview: (item: TemplateGalleryItem) => void;
  onDuplicate: (item: TemplateGalleryItem) => void;
  onCopyBody?: (item: TemplateGalleryItem) => void;
  onSendEmail?: (item: TemplateGalleryItem) => void;
  onDelete: (id: number, type: "email" | "contract" | "invoice") => void;
}

const TYPE_BADGES: Record<
  TemplateGalleryItem["type"],
  { label: string; className: string; icon: typeof Mail }
> = {
  email: {
    label: "Email",
    className: "bg-teal-50 text-teal-800 border-teal-200/80",
    icon: Mail,
  },
  contract: {
    label: "Contract",
    className: "bg-indigo-50 text-indigo-800 border-indigo-200/80",
    icon: FileSignature,
  },
  invoice: {
    label: "Invoice",
    className: "bg-amber-50 text-amber-800 border-amber-200/80",
    icon: FileText,
  },
};

export default function TemplateGalleryCard({
  item,
  isMenuOpen,
  isConfirmingDelete,
  isDuplicating,
  onToggleMenu,
  onEdit,
  onPreview,
  onDuplicate,
  onCopyBody,
  onSendEmail,
  onDelete,
}: TemplateGalleryCardProps) {
  const uid = `${item.type}-${item.id}`;
  const badge = TYPE_BADGES[item.type];
  const BadgeIcon = badge.icon;

  const subject = item.type === "email" ? item.original?.Subject : null;
  const bodyOrContent =
    item.type === "email" ? item.original?.Body : item.original?.Content;

  return (
    <article
      className={`crm-card flex flex-col transition-all hover:border-slate-300 hover:shadow-md relative ${
        isMenuOpen ? "z-30" : "z-0"
      }`}
    >
      {/* Type-Aware Visual Preview Header */}
      <div
        onClick={() => onPreview(item)}
        className="cursor-pointer rounded-t-[13px] overflow-hidden"
        title="Click to preview template"
      >
        <TemplateCardVisual
          type={item.type}
          title={item.title}
          subject={subject}
          bodyOrContent={bodyOrContent}
          image={item.image}
        />
      </div>

      {/* Card Body */}
      <div className="p-4 flex flex-col flex-1 justify-between gap-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 mb-1.5">
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${badge.className}`}
              >
                <BadgeIcon size={10} /> {badge.label}
              </span>
              {item.date && !isNaN(item.date.getTime()) && (
                <span className="text-[11px] text-slate-400">
                  {item.date.toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                  })}
                </span>
              )}
            </div>

            <h3 className="text-sm font-extrabold text-slate-900 truncate m-0">
              {item.title}
            </h3>

            {item.type === "email" && subject && (
              <p className="text-xs text-slate-500 truncate mt-0.5 mb-0">
                Subject: {subject}
              </p>
            )}
          </div>

          {/* Three-Dot Action Menu */}
          <div className="relative shrink-0">
            <button
              type="button"
              aria-label={`Actions for ${item.title}`}
              aria-expanded={isMenuOpen}
              onClick={(e) => {
                e.stopPropagation();
                onToggleMenu(uid);
              }}
              className="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 inline-flex items-center justify-center cursor-pointer transition-colors"
            >
              <MoreVertical size={17} />
            </button>

            {isMenuOpen && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute right-0 top-full mt-1 w-44 rounded-xl bg-white border border-slate-200 shadow-xl py-1 z-40"
              >
                <button
                  type="button"
                  onClick={() => onEdit(item)}
                  className="w-full px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                >
                  <Edit2 size={13} className="text-slate-400" /> Edit / Use
                </button>
                <button
                  type="button"
                  onClick={() => onPreview(item)}
                  className="w-full px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                >
                  <Eye size={13} className="text-slate-400" /> Preview
                </button>
                <button
                  type="button"
                  disabled={isDuplicating}
                  onClick={() => onDuplicate(item)}
                  className="w-full px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Copy size={13} className="text-slate-400" />
                  {isDuplicating ? "Duplicating…" : "Duplicate"}
                </button>
                {item.type === "email" && onCopyBody && (
                  <button
                    type="button"
                    onClick={() => onCopyBody(item)}
                    className="w-full px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                  >
                    <Mail size={13} className="text-slate-400" /> Copy Text
                  </button>
                )}
                {item.type === "email" && onSendEmail && (
                  <button
                    type="button"
                    onClick={() => onSendEmail(item)}
                    className="w-full px-3 py-2 text-left text-xs font-semibold text-teal-700 hover:bg-teal-50 flex items-center gap-2 cursor-pointer"
                  >
                    <Send size={13} /> Send to Client
                  </button>
                )}
                <div className="my-1 border-t border-slate-100" />
                <button
                  type="button"
                  onClick={() => onDelete(item.id, item.type)}
                  className={`w-full px-3 py-2 text-left text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors ${
                    isConfirmingDelete
                      ? "bg-red-600 text-white"
                      : "text-red-600 hover:bg-red-50"
                  }`}
                >
                  <Trash2 size={13} />
                  {isConfirmingDelete ? "Click again to delete" : "Delete"}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Fast Inline Action Footer */}
        <div className="flex items-center gap-2 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={() => onPreview(item)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer transition-colors"
          >
            <Eye size={13} /> Preview
          </button>
          <button
            type="button"
            onClick={() => onEdit(item)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg bg-slate-900 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer transition-colors"
          >
            <Edit2 size={13} /> Edit
          </button>
        </div>
      </div>
    </article>
  );
}
