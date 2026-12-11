"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { X, Sparkles, Send, ExternalLink, Loader2, AlertCircle } from "lucide-react";

interface DraftReplyModalProps {
  contactId: number;
  contactName: string;
  contactEmail?: string;
  inquiryId?: number | null;
  defaultSubject?: string;
  onClose: () => void;
  onSent: () => void;
}

export default function DraftReplyModal({
  contactId,
  contactName,
  contactEmail,
  inquiryId,
  defaultSubject,
  onClose,
  onSent,
}: DraftReplyModalProps) {
  const firstName = (contactName || "").split(" ")[0] || "there";
  const [subject, setSubject] = useState(
    defaultSubject || `Re: Your Inquiry with Us`
  );
  const [body, setBody] = useState(
    `Hi ${firstName},\n\nThank you so much for reaching out! I'd love to learn more about your plans and share our availability and packages.\n\nBest,`
  );
  const [isDraftingAI, setIsDraftingAI] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const handleGenerateAIDraft = async () => {
    if (!inquiryId) {
      setErrorMsg("No linked project/inquiry found for AI drafting.");
      return;
    }
    setErrorMsg(null);
    setIsDraftingAI(true);
    try {
      const res = await fetch("/api/ai-draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inquiryId }),
      });
      const data = await res.json();
      if (data.success && data.draft) {
        if (data.draft.Subject) setSubject(data.draft.Subject);
        if (data.draft.Body) setBody(data.draft.Body);
      } else {
        setErrorMsg(data.error || "Could not generate an AI draft.");
      }
    } catch {
      setErrorMsg("Network error while generating AI draft.");
    } finally {
      setIsDraftingAI(false);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactEmail) {
      setErrorMsg("This contact does not have an email address yet.");
      return;
    }
    if (!subject.trim() || !body.trim()) {
      setErrorMsg("Please enter both a subject and message.");
      return;
    }

    setErrorMsg(null);
    setIsSending(true);
    try {
      const res = await fetch("/api/send-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contactId,
          subject: subject.trim(),
          body: body.trim(),
        }),
      });
      const data = await res.json();
      if (data.success) {
        // Also log to Communications if we have an inquiryId
        if (inquiryId) {
          await fetch("/api/communications", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              inquiryId,
              contactDate: new Date().toISOString(),
              contactBy: "Me",
              message: `[Email Sent]\nSubject: ${subject.trim()}\n\n${body.trim()}`,
            }),
          }).catch(() => {});
        }
        onSent();
        onClose();
      } else {
        setErrorMsg(data.error || "Failed to send email.");
      }
    } catch {
      setErrorMsg("Network error while sending email.");
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="draft-reply-title"
      className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="draft-reply-title"
              className="text-base font-bold text-slate-900 m-0 truncate"
            >
              Draft Reply to {contactName}
            </h2>
            <p className="text-xs text-slate-500 m-0 mt-0.5 truncate">
              {contactEmail || "No email address on file"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close reply composer"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 bg-transparent border-0 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSend} className="p-5 space-y-4">
          {errorMsg && (
            <div className="flex items-start gap-2 rounded-lg bg-red-50 border border-red-200 px-3 py-2.5 text-xs text-red-700">
              <AlertCircle size={14} className="shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleGenerateAIDraft}
              disabled={isDraftingAI || !inquiryId}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200/80 text-xs font-semibold cursor-pointer transition-colors disabled:opacity-50"
            >
              {isDraftingAI ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <Sparkles size={13} />
              )}
              {isDraftingAI ? "Drafting with AI..." : "Generate AI Draft"}
            </button>

            <Link
              href="/dashboard/hub"
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-[#4da685] no-underline"
            >
              Open Inbox &amp; Hub
              <ExternalLink size={12} />
            </Link>
          </div>

          <div>
            <label
              htmlFor="draft-reply-subject"
              className="block text-xs font-semibold text-slate-600 mb-1"
            >
              Subject
            </label>
            <input
              id="draft-reply-subject"
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#4da685]"
              required
            />
          </div>

          <div>
            <label
              htmlFor="draft-reply-body"
              className="block text-xs font-semibold text-slate-600 mb-1"
            >
              Message
            </label>
            <textarea
              id="draft-reply-body"
              rows={7}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="w-full px-3 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#4da685] resize-y leading-relaxed"
              required
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 bg-transparent border border-slate-200 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSending || !contactEmail}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#4da685] hover:bg-[#3f8f71] text-white text-xs font-semibold border-0 cursor-pointer transition-colors disabled:opacity-50"
            >
              {isSending ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <Send size={13} />
              )}
              {isSending ? "Sending..." : "Send Email"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
