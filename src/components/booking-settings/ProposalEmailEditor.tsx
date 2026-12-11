"use client";

import React from "react";
import Link from "next/link";
import { Mail, RotateCcw, Eye, ExternalLink, Sparkles } from "lucide-react";
import { PROPOSAL_EMAIL_DEFAULTS } from "@/lib/booking-funnel-defaults";

interface ProposalEmailEditorProps {
  proposalEmail: {
    subject?: string;
    greeting?: string;
    body?: string;
    ctaText?: string;
  };
  companyName?: string;
  onUpdateField: (field: "subject" | "greeting" | "body", value: string) => void;
  onResetField: (field: "subject" | "greeting" | "body") => void;
  onResetAll: () => void;
}

const SAMPLE_CLIENT_NAME = "Jodi";

function interpolateSample(text: string, company: string): string {
  return (text || "")
    .replace(/\[Name\]/gi, SAMPLE_CLIENT_NAME)
    .replace(/\[Company\]/gi, company);
}

export default function ProposalEmailEditor({
  proposalEmail,
  companyName,
  onUpdateField,
  onResetField,
  onResetAll,
}: ProposalEmailEditorProps) {
  const studioName = companyName?.trim() || "Your Studio";

  const subject = proposalEmail?.subject ?? PROPOSAL_EMAIL_DEFAULTS.subject;
  const greeting = proposalEmail?.greeting ?? PROPOSAL_EMAIL_DEFAULTS.greeting;
  const body = proposalEmail?.body ?? PROPOSAL_EMAIL_DEFAULTS.body;
  const ctaText = proposalEmail?.ctaText || PROPOSAL_EMAIL_DEFAULTS.ctaText;

  const isSubjectCustom = subject !== PROPOSAL_EMAIL_DEFAULTS.subject;
  const isGreetingCustom = greeting !== PROPOSAL_EMAIL_DEFAULTS.greeting;
  const isBodyCustom = body !== PROPOSAL_EMAIL_DEFAULTS.body;
  const hasAnyCustom = isSubjectCustom || isGreetingCustom || isBodyCustom;

  const previewSubject = interpolateSample(
    subject || PROPOSAL_EMAIL_DEFAULTS.subject,
    studioName
  );
  const previewGreeting = interpolateSample(
    greeting || PROPOSAL_EMAIL_DEFAULTS.greeting,
    studioName
  );
  const previewBody = interpolateSample(
    body || PROPOSAL_EMAIL_DEFAULTS.body,
    studioName
  );

  const appendToken = (
    field: "subject" | "greeting" | "body",
    currentValue: string,
    token: string
  ) => {
    const needsSpace = currentValue.length > 0 && !/\s$/.test(currentValue);
    onUpdateField(field, `${currentValue}${needsSpace ? " " : ""}${token}`);
  };

  return (
    <div className="rounded-xl bg-white border border-slate-200/90 p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] min-w-0">
      {/* Section Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 mb-5 pb-4 border-b border-slate-100">
        <div className="min-w-0">
          <h2 className="text-base font-bold text-slate-900 m-0">
            Initial Proposal Email
          </h2>
          <p className="text-xs text-slate-500 mt-1 mb-0">
            Sent automatically when you create a new public booking or send a
            proposal from the pipeline.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasAnyCustom && (
            <button
              type="button"
              onClick={onResetAll}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 border border-slate-200 cursor-pointer transition-colors"
            >
              <RotateCcw size={12} />
              Reset Section
            </button>
          )}
          <Link
            href="/dashboard/email-settings"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-teal-700 hover:bg-teal-50 bg-white border border-teal-200/80 no-underline transition-colors"
          >
            <Mail size={12} />
            Email Settings
            <ExternalLink size={11} />
          </Link>
        </div>
      </div>

      {/* Main Split: Editor Left + Live Sample Preview Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Form Inputs (7 cols) */}
        <div className="lg:col-span-7 space-y-5 min-w-0">
          {/* Dynamic Variable Reference Strip */}
          <div className="rounded-lg bg-slate-50 border border-slate-200/80 px-3.5 py-2.5 flex flex-wrap items-center gap-2 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
              <Sparkles size={12} className="text-teal-700" />
              Variables:
            </span>
            <code className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-teal-800 font-semibold text-[11px]">
              [Name]
            </code>
            <span className="text-slate-400">client first name</span>
            <span className="text-slate-300">•</span>
            <code className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-teal-800 font-semibold text-[11px]">
              [Company]
            </code>
            <span className="text-slate-400">your studio name</span>
          </div>

          {/* Subject Line */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="proposal-email-subject"
                className="text-[11px] font-bold uppercase tracking-wider text-slate-500"
              >
                Email Subject Line
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => appendToken("subject", subject, "[Name]")}
                  className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-100 hover:bg-teal-50 text-slate-600 hover:text-teal-800 border-0 cursor-pointer"
                >
                  + [Name]
                </button>
                <button
                  type="button"
                  onClick={() => appendToken("subject", subject, "[Company]")}
                  className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-100 hover:bg-teal-50 text-slate-600 hover:text-teal-800 border-0 cursor-pointer"
                >
                  + [Company]
                </button>
                {isSubjectCustom && (
                  <button
                    type="button"
                    onClick={() => onResetField("subject")}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 hover:text-slate-700 bg-transparent border-0 px-1 cursor-pointer"
                    title="Reset subject to default"
                  >
                    <RotateCcw size={11} />
                    Reset
                  </button>
                )}
              </div>
            </div>
            <input
              id="proposal-email-subject"
              type="text"
              value={subject}
              onChange={(e) => onUpdateField("subject", e.target.value)}
              placeholder={PROPOSAL_EMAIL_DEFAULTS.subject}
              className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 transition-colors"
            />
          </div>

          {/* Greeting */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="proposal-email-greeting"
                className="text-[11px] font-bold uppercase tracking-wider text-slate-500"
              >
                Greeting
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => appendToken("greeting", greeting, "[Name]")}
                  className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-100 hover:bg-teal-50 text-slate-600 hover:text-teal-800 border-0 cursor-pointer"
                >
                  + [Name]
                </button>
                {isGreetingCustom && (
                  <button
                    type="button"
                    onClick={() => onResetField("greeting")}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 hover:text-slate-700 bg-transparent border-0 px-1 cursor-pointer"
                    title="Reset greeting to default"
                  >
                    <RotateCcw size={11} />
                    Reset
                  </button>
                )}
              </div>
            </div>
            <input
              id="proposal-email-greeting"
              type="text"
              value={greeting}
              onChange={(e) => onUpdateField("greeting", e.target.value)}
              placeholder={PROPOSAL_EMAIL_DEFAULTS.greeting}
              className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 transition-colors"
            />
          </div>

          {/* Body */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="proposal-email-body"
                className="text-[11px] font-bold uppercase tracking-wider text-slate-500"
              >
                Email Body
              </label>
              {isBodyCustom && (
                <button
                  type="button"
                  onClick={() => onResetField("body")}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 hover:text-slate-700 bg-transparent border-0 px-1 cursor-pointer"
                  title="Reset body to default"
                >
                  <RotateCcw size={11} />
                  Reset
                </button>
              )}
            </div>
            <textarea
              id="proposal-email-body"
              rows={5}
              value={body}
              onChange={(e) => onUpdateField("body", e.target.value)}
              placeholder={PROPOSAL_EMAIL_DEFAULTS.body}
              className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 resize-y leading-relaxed transition-colors"
            />
          </div>

          {/* Preserved Email Settings Note */}
          <div className="rounded-lg bg-slate-50 border border-slate-200/70 px-4 py-3 text-xs text-slate-600 flex items-start gap-2">
            <Mail size={14} className="text-teal-700 shrink-0 mt-0.5" />
            <span>
              <strong>Note:</strong> To customize colors, logo headers, and
              global email branding, visit the{" "}
              <Link
                href="/dashboard/email-settings"
                className="text-teal-700 font-semibold hover:underline"
              >
                Email Settings
              </Link>{" "}
              page.
            </span>
          </div>
        </div>

        {/* Right: Live Sample Email Preview (5 cols) */}
        <div className="lg:col-span-5 rounded-xl bg-[#f8f9fb] border border-slate-200/90 p-4 min-w-0">
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <Eye size={12} />
              Live Email Preview
            </span>
            <span className="text-[10px] font-semibold text-slate-400">
              Sample: {SAMPLE_CLIENT_NAME} • {studioName}
            </span>
          </div>

          <div className="rounded-xl bg-white border border-slate-200/80 overflow-hidden shadow-xs">
            {/* Mock Inbox Header */}
            <div className="px-4 py-3 bg-slate-50/90 border-b border-slate-100 space-y-1">
              <div className="text-[11px] text-slate-400 truncate">
                From:{" "}
                <span className="font-semibold text-slate-600">
                  {studioName}
                </span>
              </div>
              <div className="text-xs font-bold text-slate-900 break-words">
                {previewSubject}
              </div>
            </div>

            {/* Mock Email Body */}
            <div className="p-4 sm:p-5 space-y-3.5 text-sm">
              <div className="font-semibold text-slate-900 break-words">
                {previewGreeting}
              </div>
              <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-wrap break-words m-0">
                {previewBody}
              </p>
              <div className="pt-1">
                <span className="inline-flex items-center justify-center px-4 py-2 rounded-lg bg-teal-700 text-white text-xs font-bold">
                  {ctaText}
                </span>
              </div>
              <div className="pt-3 border-t border-slate-100 text-[11px] text-slate-400">
                Sent by {studioName} via Clover
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
