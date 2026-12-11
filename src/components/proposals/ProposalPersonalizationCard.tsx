"use client";

import React, { useEffect, useState } from "react";
import {
  Image as ImageIcon,
  AlertTriangle,
  Sparkles,
  Check,
  X,
} from "lucide-react";
import { PROPOSAL_NOTE_STARTERS } from "@/lib/proposal-builder-utils";

interface ProposalPersonalizationCardProps {
  proposalTitle: string;
  coverImage: string;
  customNotes: string;
  selectedClientFirstName?: string;
  onChangeCoverImage: (url: string) => void;
  onChangeNotes: (notes: string) => void;
}

export default function ProposalPersonalizationCard({
  proposalTitle,
  coverImage,
  customNotes,
  selectedClientFirstName,
  onChangeCoverImage,
  onChangeNotes,
}: ProposalPersonalizationCardProps) {
  const [imgError, setImgError] = useState(false);

  // Reset image error state whenever URL changes
  useEffect(() => {
    setImgError(false);
  }, [coverImage]);

  const trimmedCover = (coverImage || "").trim();

  const insertNameToken = () => {
    const current = customNotes || "";
    const needsSpace = current.length > 0 && !/\s$/.test(current);
    onChangeNotes(`${current}${needsSpace ? " " : ""}[Name]`);
  };

  const appendStarter = (text: string) => {
    const current = (customNotes || "").trim();
    if (current.includes(text)) return;
    const next = current ? `${current}\n\n${text}` : text;
    onChangeNotes(next);
  };

  const hasNameToken = /\[Name\]/i.test(customNotes || "");

  return (
    <section
      id="section-personalization"
      className="rounded-2xl bg-white border border-slate-200/90 p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] min-w-0"
    >
      <div className="flex items-center gap-2 mb-4">
        <span className="w-7 h-7 rounded-lg bg-amber-50 text-amber-700 inline-flex items-center justify-center shrink-0">
          <ImageIcon size={15} aria-hidden="true" />
        </span>
        <div>
          <h3 className="text-sm font-extrabold text-slate-900 m-0">
            Personalization
          </h3>
          <p className="text-xs text-slate-400 m-0">
            Add a custom cover photo and a warm note for the couple.
          </p>
        </div>
      </div>

      <div className="space-y-5">
        {/* Cover Image URL + Live Thumbnail Preview */}
        <div className="space-y-3">
          <div>
            <label
              htmlFor="proposal-cover-image-url"
              className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5"
            >
              Cover Image URL (Optional)
            </label>
            <div className="relative">
              <input
                id="proposal-cover-image-url"
                type="url"
                value={coverImage}
                onChange={(e) => onChangeCoverImage(e.target.value)}
                placeholder="https://images.example.com/couple-hero.jpg"
                className="w-full px-3.5 py-2.5 pr-9 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 transition-colors"
              />
              {trimmedCover && (
                <button
                  type="button"
                  onClick={() => onChangeCoverImage("")}
                  aria-label="Clear cover image URL"
                  title="Clear URL"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded text-slate-400 hover:text-slate-700 bg-transparent border-0 cursor-pointer"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          </div>

          {/* Live Thumbnail Preview */}
          {trimmedCover && (
            <div className="rounded-xl border border-slate-200/90 bg-slate-50 overflow-hidden">
              {imgError ? (
                <div className="p-4 flex items-center gap-2.5 text-xs text-amber-800 bg-amber-50/80">
                  <AlertTriangle size={15} className="text-amber-600 shrink-0" />
                  <span>
                    Could not load image preview — check that the URL is a
                    direct, publicly accessible image link.
                  </span>
                </div>
              ) : (
                <div className="relative aspect-[16/7] w-full bg-slate-900 overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={trimmedCover}
                    alt="Proposal cover preview"
                    onError={() => setImgError(true)}
                    className="w-full h-full object-cover object-center"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-slate-950/20 to-transparent flex flex-col justify-end p-4">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-white/75">
                      Cover Preview
                    </span>
                    <div className="text-sm sm:text-base font-extrabold text-white truncate">
                      {proposalTitle || "New Wedding Proposal"}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Personal Note + Variable Helper + 1-Click Starter Snippets */}
        <div className="space-y-2.5 pt-1 border-t border-slate-100">
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3">
            <label
              htmlFor="proposal-personal-note"
              className="text-[11px] font-bold uppercase tracking-wider text-slate-500"
            >
              Personal Note (Optional)
            </label>
            <button
              type="button"
              onClick={insertNameToken}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200/80 text-[11px] font-semibold cursor-pointer transition-colors"
            >
              + Insert [Name]
            </button>
          </div>

          <textarea
            id="proposal-personal-note"
            value={customNotes}
            onChange={(e) => onChangeNotes(e.target.value)}
            rows={5}
            placeholder="Hi [Name], I'm so excited to be part of your day..."
            className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 resize-y leading-relaxed transition-colors"
          />

          {hasNameToken && selectedClientFirstName && (
            <p className="text-[11px] text-slate-500 m-0">
              <code>[Name]</code> will personalize as{" "}
              <strong className="text-slate-800">
                {selectedClientFirstName}
              </strong>
              .
            </p>
          )}

          {/* 1-Click Starter Snippets */}
          <div className="rounded-xl bg-[#f8f9fb] border border-slate-200/80 p-3 space-y-2">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              <Sparkles size={11} className="text-teal-700" />
              <span>Note Starters (appends cleanly)</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {PROPOSAL_NOTE_STARTERS.map((starter) => {
                const alreadyAdded = (customNotes || "").includes(starter.text);
                return (
                  <button
                    key={starter.id}
                    type="button"
                    disabled={alreadyAdded}
                    onClick={() => appendStarter(starter.text)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors ${
                      alreadyAdded
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200/80 cursor-default"
                        : "bg-white hover:bg-teal-50 text-slate-700 hover:text-teal-800 border-slate-200 hover:border-teal-200 cursor-pointer"
                    }`}
                  >
                    {alreadyAdded && <Check size={11} />}
                    <span>{starter.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
