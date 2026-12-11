"use client";

import { useState, useEffect } from "react";
import { Download, Eye, Sparkles, X } from "lucide-react";
import {
  PRE_DESIGNED_TEMPLATES,
  type PreDesignedTemplate,
} from "@/app/dashboard/templates/libraryData";
import TemplateCardVisual from "./TemplateCardVisual";

interface TemplateLibraryModalProps {
  isOpen: boolean;
  defaultFilter: "All" | "Email" | "Contract" | "Invoice";
  importingId: string | null;
  onClose: () => void;
  onImport: (tmpl: PreDesignedTemplate) => void;
  onPreview: (tmpl: PreDesignedTemplate) => void;
}

export default function TemplateLibraryModal({
  isOpen,
  defaultFilter,
  importingId,
  onClose,
  onImport,
  onPreview,
}: TemplateLibraryModalProps) {
  const [libraryFilter, setLibraryFilter] = useState<
    "All" | "Email" | "Contract" | "Invoice"
  >(defaultFilter);

  useEffect(() => {
    if (isOpen) {
      setLibraryFilter(defaultFilter);
    }
  }, [isOpen, defaultFilter]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const counts = {
    All: PRE_DESIGNED_TEMPLATES.length,
    Email: PRE_DESIGNED_TEMPLATES.filter((t) => t.type === "email").length,
    Contract: PRE_DESIGNED_TEMPLATES.filter((t) => t.type === "contract").length,
    Invoice: PRE_DESIGNED_TEMPLATES.filter((t) => t.type === "invoice").length,
  };

  const visibleTemplates =
    libraryFilter === "All"
      ? PRE_DESIGNED_TEMPLATES
      : PRE_DESIGNED_TEMPLATES.filter(
          (t) => t.type.toLowerCase() === libraryFilter.toLowerCase()
        );

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Template library"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="modal-box max-w-[980px] w-full p-0 overflow-hidden flex flex-col max-h-[90dvh] bg-slate-50"
      >
        {/* Modal Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-slate-200 bg-white flex flex-wrap items-start justify-between gap-3 shrink-0">
          <div>
            <div className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-teal-700 mb-1">
              <Sparkles size={11} /> Photography Starter Library
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 m-0">
              Import from Library
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 mb-0">
              One-click photography email replies, booking confirmations, contracts, and invoice templates.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close library"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        {/* Category Filter Strip */}
        <div className="px-5 sm:px-6 py-3 border-b border-slate-200 bg-white/80 flex flex-wrap items-center gap-2 shrink-0">
          {(["All", "Email", "Contract", "Invoice"] as const).map((tab) => {
            const active = libraryFilter === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setLibraryFilter(tab)}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                  active
                    ? "bg-slate-900 border-slate-900 text-white"
                    : "bg-white border-slate-200 text-slate-600 hover:border-slate-300"
                }`}
              >
                <span>{tab}</span>
                <span
                  className={`text-[10px] tabular-nums ${
                    active ? "text-white/75" : "text-slate-400"
                  }`}
                >
                  ({counts[tab]})
                </span>
              </button>
            );
          })}
        </div>

        {/* Templates Grid */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {visibleTemplates.map((tmpl) => (
              <div
                key={tmpl.id}
                className="crm-card overflow-hidden flex flex-col bg-white"
              >
                <TemplateCardVisual
                  type={tmpl.type}
                  title={tmpl.title}
                  subject={tmpl.subject}
                  bodyOrContent={tmpl.type === "email" ? tmpl.body : tmpl.content}
                  image={tmpl.image}
                  compact={true}
                />

                <div className="p-4 flex flex-col flex-1 justify-between gap-3">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-teal-700">
                        {tmpl.tag || tmpl.subtitle}
                      </span>
                    </div>
                    <h3 className="text-sm font-extrabold text-slate-900 m-0">
                      {tmpl.title}
                    </h3>
                    {tmpl.description && (
                      <p className="text-xs text-slate-500 mt-1 mb-0 line-clamp-2">
                        {tmpl.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => onPreview(tmpl)}
                      className="px-2.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Eye size={13} /> Preview
                    </button>
                    <button
                      type="button"
                      onClick={() => onImport(tmpl)}
                      disabled={importingId === tmpl.id}
                      className="flex-1 py-2 px-3 rounded-lg bg-slate-900 hover:bg-teal-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
                    >
                      <Download size={13} />
                      {importingId === tmpl.id ? "Importing…" : "Import"}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
