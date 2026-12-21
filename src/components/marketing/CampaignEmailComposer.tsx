"use client";

import { useState, useRef } from "react";
import { sanitizeHtml } from "@/lib/sanitize-html";
import {
  Bold,
  CornerDownLeft,
  Eye,
  Italic,
  Link2,
  PenLine,
  Sparkles,
  User,
} from "lucide-react";
import {
  renderCampaignPreviewHtml,
  renderCampaignPreviewSubject,
} from "@/lib/campaign-templates";

interface CampaignEmailComposerProps {
  subject: string;
  body: string;
  onChangeBody: (nextBody: string) => void;
  sampleName?: string;
}

export default function CampaignEmailComposer({
  subject,
  body,
  onChangeBody,
  sampleName = "Jodi",
}: CampaignEmailComposerProps) {
  const [mode, setMode] = useState<"write" | "preview">("write");
  const [showLinkBar, setShowLinkBar] = useState(false);
  const [linkText, setLinkText] = useState("");
  const [linkUrl, setLinkUrl] = useState("https://");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const insertAtCursor = (before: string, after = "", fallbackInner = "") => {
    const el = textareaRef.current;
    if (!el) {
      onChangeBody(`${body}${before}${fallbackInner}${after}`);
      return;
    }

    const start = el.selectionStart ?? body.length;
    const end = el.selectionEnd ?? body.length;
    const selected = body.slice(start, end) || fallbackInner;
    const nextValue = `${body.slice(0, start)}${before}${selected}${after}${body.slice(end)}`;
    onChangeBody(nextValue);

    requestAnimationFrame(() => {
      el.focus();
      const cursorPos = start + before.length + selected.length + after.length;
      el.setSelectionRange(cursorPos, cursorPos);
    });
  };

  const handleInsertLink = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedUrl = linkUrl.trim();
    if (!trimmedUrl) return;
    const label = linkText.trim() || trimmedUrl;
    const safeUrl = /^https?:\/\//i.test(trimmedUrl) ? trimmedUrl : `https://${trimmedUrl}`;
    insertAtCursor(
      `<a href="${safeUrl}" style="color:#0f766e;text-decoration:underline;">${label}</a>`
    );
    setLinkText("");
    setLinkUrl("https://");
    setShowLinkBar(false);
  };

  const wordCount = body
    .replace(/<[^>]+>/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

  return (
    <div className="crm-card overflow-hidden flex flex-col">
      {/* Header + Write / Preview Toggle */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-2.5 bg-white">
        <div>
          <label
            htmlFor="campaign-email-body"
            className="block text-sm font-bold text-slate-900 m-0"
          >
            Email Body
          </label>
          <p className="text-[11px] text-slate-500 mt-0.5 mb-0">
            Write naturally or use quick formatting buttons — HTML and{" "}
            <code className="px-1 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
              [Name]
            </code>{" "}
            variables are supported.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Email body mode"
          className="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200/80 shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "write"}
            onClick={() => setMode("write")}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-bold transition-colors cursor-pointer ${
              mode === "write"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <PenLine size={12} /> Write
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "preview"}
            onClick={() => setMode("preview")}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-bold transition-colors cursor-pointer ${
              mode === "preview"
                ? "bg-white text-teal-800 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Eye size={12} /> Preview
          </button>
        </div>
      </div>

      {mode === "write" ? (
        <>
          {/* Guided Formatting & Variable Chips Bar */}
          <div className="px-4 sm:px-5 py-2.5 bg-slate-50/90 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {/* Variable Insert Chip */}
              <button
                type="button"
                onClick={() => insertAtCursor("[Name]")}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-800 text-xs font-bold transition-colors cursor-pointer"
                title="Insert contact's name"
              >
                <User size={12} /> + [Name]
              </button>

              <div className="h-4 w-px bg-slate-200 mx-1 hidden xs:block" />

              {/* Formatting Helpers */}
              <button
                type="button"
                onClick={() => insertAtCursor("<b>", "</b>", "bold text")}
                title="Bold text"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                <Bold size={13} />
                <span className="hidden sm:inline">Bold</span>
              </button>

              <button
                type="button"
                onClick={() => insertAtCursor("<i>", "</i>", "italic text")}
                title="Italic text"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                <Italic size={13} />
                <span className="hidden sm:inline">Italic</span>
              </button>

              <button
                type="button"
                onClick={() => insertAtCursor("\n\n")}
                title="Insert paragraph break"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                <CornerDownLeft size={13} />
                <span className="hidden sm:inline">Break</span>
              </button>

              <button
                type="button"
                onClick={() => setShowLinkBar((prev) => !prev)}
                title="Insert clickable link"
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-xs font-semibold cursor-pointer transition-colors ${
                  showLinkBar
                    ? "bg-slate-900 border-slate-900 text-white"
                    : "bg-white hover:bg-slate-100 border-slate-200 text-slate-700"
                }`}
              >
                <Link2 size={13} />
                <span className="hidden sm:inline">Link</span>
              </button>
            </div>

            <span className="text-[11px] text-slate-400 tabular-nums">
              {wordCount} {wordCount === 1 ? "word" : "words"}
            </span>
          </div>

          {/* Optional Inline Link Inserter */}
          {showLinkBar && (
            <form
              onSubmit={handleInsertLink}
              className="px-4 sm:px-5 py-2.5 bg-teal-50/50 border-b border-teal-100 flex flex-wrap items-center gap-2"
            >
              <input
                type="text"
                value={linkText}
                onChange={(e) => setLinkText(e.target.value)}
                placeholder="Link label (e.g. Book Your Session)"
                className="flex-1 min-w-[140px] px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs focus:border-teal-600 focus:outline-none"
              />
              <input
                type="url"
                required
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://studio.crmarx.com/booking"
                className="flex-1 min-w-[180px] px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs focus:border-teal-600 focus:outline-none"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold cursor-pointer"
              >
                Insert
              </button>
              <button
                type="button"
                onClick={() => setShowLinkBar(false)}
                className="px-2 py-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                Cancel
              </button>
            </form>
          )}

          {/* Composer Textarea */}
          <div className="p-4 sm:p-5">
            <textarea
              id="campaign-email-body"
              ref={textareaRef}
              value={body}
              onChange={(e) => onChangeBody(e.target.value)}
              placeholder={"Hi [Name],\n\nWe are excited to announce..."}
              className="w-full min-h-[300px] p-3.5 rounded-xl border border-slate-200 focus:border-teal-600 focus:outline-none text-sm leading-relaxed text-slate-800 resize-y bg-white font-sans"
            />
          </div>
        </>
      ) : (
        /* Live Email Preview */
        <div className="p-4 sm:p-6 bg-slate-50/80">
          <div className="max-w-[560px] mx-auto rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
            {/* Mock Email Envelope Header */}
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200/80 space-y-1 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400 font-semibold">Sample Recipient</span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 text-[10px] font-bold">
                  <Sparkles size={10} /> Preview as {sampleName}
                </span>
              </div>
              <div className="text-slate-600">
                <strong className="text-slate-800">To:</strong> {sampleName} &lt;
                {sampleName.toLowerCase()}@example.com&gt;
              </div>
              <div className="text-slate-700">
                <strong className="text-slate-800">Subject:</strong>{" "}
                {renderCampaignPreviewSubject(subject, sampleName)}
              </div>
            </div>

            {/* Rendered Email Body */}
            <div
              className="p-5 sm:p-6 text-sm leading-relaxed text-slate-700 space-y-2 break-words"
              dangerouslySetInnerHTML={{
                __html: sanitizeHtml(renderCampaignPreviewHtml(body, sampleName)),
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
