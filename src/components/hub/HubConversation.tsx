"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  ArrowLeft,
  Bot,
  Trash2,
  Send,
  Mail,
  StickyNote,
  Paperclip,
  FileText,
  Sparkles,
  PanelRight,
  Loader2,
  X,
  MessageCircle,
  ClipboardList,
  ChevronDown,
} from "lucide-react";
import {
  HubInquiry,
  getServiceBadgeStyle,
  isFormSubmissionMessage,
  parseFormSubmission,
  stripHtmlAndEntities,
} from "@/lib/hub-utils";

export interface EmailAttachmentPayload {
  filename: string;
  content: string; // base64
  contentType: string;
  size: number;
}

interface HubConversationProps {
  inquiry: HubInquiry;
  messages: any[];
  templates: any[];
  pendingDraftForThread: any | null;
  isDraftingAI: boolean;
  isDeleting: boolean;
  isSending: boolean;
  showContextPanel: boolean;
  onToggleContextPanel: () => void;
  onBackMobile: () => void;
  onDeleteThread: () => void;
  onGenerateAiDraft: () => void;
  onSendEmailReply: (params: {
    subject: string;
    body: string;
    attachments: EmailAttachmentPayload[];
    usedDraftId?: number;
  }) => Promise<boolean>;
  onLogInternalNote: (note: string) => Promise<boolean>;
}

function extractSubjectAndBody(rawMessage: string): {
  subject?: string;
  body: string;
  isSentEmail: boolean;
} {
  const cleaned = stripHtmlAndEntities(rawMessage);
  const isSentEmail = /^\[Email Sent(?: by AI)?\]/i.test(cleaned);
  const withoutTag = cleaned.replace(/^\[Email Sent(?: by AI)?\]\s*/i, "");
  const subjMatch = withoutTag.match(/^Subject:\s*([^\n]+)\n+([\s\S]*)$/i);
  if (subjMatch) {
    return {
      subject: subjMatch[1].trim(),
      body: subjMatch[2].trim(),
      isSentEmail,
    };
  }
  return { body: withoutTag.trim(), isSentEmail };
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function HubConversation({
  inquiry,
  messages,
  templates,
  pendingDraftForThread,
  isDraftingAI,
  isDeleting,
  isSending,
  showContextPanel,
  onToggleContextPanel,
  onBackMobile,
  onDeleteThread,
  onGenerateAiDraft,
  onSendEmailReply,
  onLogInternalNote,
}: HubConversationProps) {
  const [composerMode, setComposerMode] = useState<"email" | "note">(
    inquiry.Email ? "email" : "note"
  );
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [attachments, setAttachments] = useState<EmailAttachmentPayload[]>([]);
  const [insertedDraftId, setInsertedDraftId] = useState<number | undefined>(undefined);
  const [isTemplateMenuOpen, setIsTemplateMenuOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const templateMenuRef = useRef<HTMLDivElement>(null);

  // Reset composer cleanly when switching threads
  useEffect(() => {
    setComposerMode(inquiry.Email ? "email" : "note");
    const cleanService = (inquiry.Service_Type || "Your Inquiry").replace(/^Form Submission:\s*/i, "");
    setSubject(`Re: ${cleanService}`);
    setBody("");
    setAttachments([]);
    setInsertedDraftId(undefined);
    setIsTemplateMenuOpen(false);
    setConfirmDeleteOpen(false);
  }, [inquiry.Inquiry_ID, inquiry.Email, inquiry.Service_Type]);

  // Scroll to newest message when messages update
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, inquiry.Inquiry_ID]);

  // Close template menu on outside click
  useEffect(() => {
    if (!isTemplateMenuOpen) return;
    const onClick = (e: MouseEvent) => {
      if (templateMenuRef.current && !templateMenuRef.current.contains(e.target as Node)) {
        setIsTemplateMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [isTemplateMenuOpen]);

  const serviceBadge = getServiceBadgeStyle(inquiry.Service_Type);
  const firstName = (inquiry.Contact_Name || "there").split(" ")[0];

  const handleApplyTemplate = (tpl: any) => {
    const filledSubject = String(tpl.Subject || "")
      .replace(/\[Name\]|\{Name\}/gi, firstName)
      .replace(/\[Client Name\]|\{Client Name\}/gi, inquiry.Contact_Name || firstName);
    const filledBody = String(tpl.Body || "")
      .replace(/\[Name\]|\{Name\}/gi, firstName)
      .replace(/\[Client Name\]|\{Client Name\}/gi, inquiry.Contact_Name || firstName);

    setComposerMode("email");
    if (filledSubject) setSubject(filledSubject);
    setBody(filledBody);
    setInsertedDraftId(undefined);
    setIsTemplateMenuOpen(false);
  };

  const handleInsertAiDraft = () => {
    if (pendingDraftForThread) {
      setComposerMode("email");
      if (pendingDraftForThread.Subject) {
        setSubject(stripHtmlAndEntities(pendingDraftForThread.Subject, true));
      }
      setBody(stripHtmlAndEntities(pendingDraftForThread.Body || ""));
      setInsertedDraftId(pendingDraftForThread.Draft_ID);
    } else {
      onGenerateAiDraft();
    }
  };

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList).slice(0, 5 - attachments.length);
    const next: EmailAttachmentPayload[] = [];

    for (const file of files) {
      // Cap single file attachment to 8MB for safe JSON upload
      if (file.size > 8 * 1024 * 1024) continue;
      const base64 = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = String(reader.result || "");
          const idx = result.indexOf(",");
          resolve(idx >= 0 ? result.slice(idx + 1) : result);
        };
        reader.onerror = () => resolve("");
        reader.readAsDataURL(file);
      });
      if (base64) {
        next.push({
          filename: file.name,
          content: base64,
          contentType: file.type || "application/octet-stream",
          size: file.size,
        });
      }
    }

    if (next.length > 0) {
      setComposerMode("email");
      setAttachments((prev) => [...prev, ...next]);
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSubmit = async () => {
    if (!body.trim() || isSending) return;
    if (composerMode === "email") {
      if (!subject.trim()) return;
      const ok = await onSendEmailReply({
        subject: subject.trim(),
        body: body.trim(),
        attachments,
        usedDraftId: insertedDraftId,
      });
      if (ok) {
        setBody("");
        setAttachments([]);
        setInsertedDraftId(undefined);
      }
    } else {
      const ok = await onLogInternalNote(body.trim());
      if (ok) {
        setBody("");
      }
    }
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-slate-50/40">
      {/* Conversation Header */}
      <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2 bg-white shrink-0">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <button
            type="button"
            aria-label="Back to threads"
            onClick={onBackMobile}
            className="md:hidden inline-flex items-center justify-center w-8 h-8 -ml-1 rounded-lg text-slate-500 hover:bg-slate-100 bg-transparent border-0 cursor-pointer shrink-0"
          >
            <ArrowLeft size={18} />
          </button>

          <div className="w-9 h-9 rounded-full bg-teal-700 text-white text-sm font-bold flex items-center justify-center shrink-0">
            {(inquiry.Contact_Name || "?").charAt(0).toUpperCase()}
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="font-bold text-sm sm:text-base text-slate-900 truncate m-0">
                {inquiry.Contact_Name || "Unknown Client"}
              </h2>
              <span
                className={`hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${serviceBadge.className}`}
              >
                {serviceBadge.label}
              </span>
            </div>
            <div className="text-xs text-slate-500 truncate">{inquiry.Email || "No email on file"}</div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onGenerateAiDraft}
            disabled={isDraftingAI}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/80 text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
            title="Generate AI reply draft"
          >
            {isDraftingAI ? (
              <Loader2 size={13} className="animate-spin" />
            ) : (
              <Bot size={13} />
            )}
            <span className="hidden sm:inline">{isDraftingAI ? "Drafting..." : "AI Draft"}</span>
          </button>

          <button
            type="button"
            onClick={onToggleContextPanel}
            aria-label={showContextPanel ? "Hide context panel" : "Show context panel"}
            title={showContextPanel ? "Hide client context" : "Show client context"}
            className={`inline-flex items-center justify-center w-8 h-8 rounded-lg border transition-colors cursor-pointer ${
              showContextPanel
                ? "bg-teal-50 border-teal-200 text-teal-700"
                : "bg-white border-slate-200 text-slate-500 hover:text-slate-900 hover:bg-slate-50"
            }`}
          >
            <PanelRight size={15} />
          </button>

          <button
            type="button"
            onClick={() => setConfirmDeleteOpen(true)}
            disabled={isDeleting}
            aria-label="Delete thread"
            title="Delete thread"
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200 bg-white text-slate-400 hover:text-red-600 hover:border-red-200 hover:bg-red-50 transition-colors cursor-pointer"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      {/* Inline Delete Confirmation Banner */}
      {confirmDeleteOpen && (
        <div className="px-4 py-2.5 bg-red-50 border-b border-red-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <span className="text-xs font-semibold text-red-800">
            Delete this inquiry thread permanently? This cannot be undone.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmDeleteOpen(false)}
              className="px-2.5 py-1 rounded-md bg-white border border-slate-200 text-slate-600 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isDeleting}
              onClick={() => {
                setConfirmDeleteOpen(false);
                onDeleteThread();
              }}
              className="px-2.5 py-1 rounded-md bg-red-600 hover:bg-red-700 text-white text-xs font-bold border-0 cursor-pointer disabled:opacity-60"
            >
              {isDeleting ? "Deleting..." : "Delete"}
            </button>
          </div>
        </div>
      )}

      {/* Pending AI Draft Quick Banner */}
      {pendingDraftForThread && !insertedDraftId && (
        <div className="px-4 py-2 bg-indigo-50/90 border-b border-indigo-200/80 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 text-xs text-indigo-900 min-w-0">
            <Sparkles size={14} className="text-indigo-600 shrink-0" />
            <span className="truncate">
              <strong>AI Draft ready</strong> by {pendingDraftForThread.Agents?.Name || "Assistant"}:{" "}
              <span className="text-indigo-700">
                {stripHtmlAndEntities(pendingDraftForThread.Subject || "", true)}
              </span>
            </span>
          </div>
          <button
            type="button"
            onClick={handleInsertAiDraft}
            className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold border-0 cursor-pointer shrink-0 transition-colors"
          >
            Insert into Reply
          </button>
        </div>
      )}

      {/* Chronological Message History */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-5 space-y-4">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center text-slate-400 py-12">
            <MessageCircle size={36} className="mb-2.5 opacity-40" />
            <p className="text-sm font-semibold text-slate-600 mb-0.5">No messages yet</p>
            <p className="text-xs text-slate-400 max-w-xs">
              Send an email below, insert a quick template, or log an internal note to start the conversation.
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const sender = msg.Last_Contact_By || "Client";
            const lowerSender = sender.toLowerCase();
            const isNote = lowerSender.includes("note");
            const isClient =
              lowerSender.includes("client") ||
              lowerSender.includes("lead") ||
              (!lowerSender.includes("vendor") && !lowerSender.includes("(ai)") && !isNote);
            const isForm = isFormSubmissionMessage(msg.Message);
            const timestamp = msg.Last_Contact_Date
              ? new Date(msg.Last_Contact_Date).toLocaleString([], {
                  dateStyle: "medium",
                  timeStyle: "short",
                })
              : "";

            // Render structured Form Submission Card
            if (isForm) {
              const parsed = parseFormSubmission(msg.Message);
              return (
                <div key={msg.Comm_ID} className="flex flex-col items-start">
                  <div className="text-[11px] text-slate-400 font-medium mb-1 px-1">
                    {timestamp} • {sender}
                  </div>
                  <div className="w-full max-w-[92%] sm:max-w-[85%] rounded-2xl border border-teal-200/80 bg-white shadow-2xs overflow-hidden">
                    <div className="px-4 py-2.5 bg-teal-50/70 border-b border-teal-100 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-bold text-teal-900">
                        <ClipboardList size={14} className="text-teal-700" />
                        <span>{parsed.formTitle || "Inquiry Form Submission"}</span>
                      </div>
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white text-teal-700 border border-teal-200/80">
                        Form
                      </span>
                    </div>
                    <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {parsed.fields.length > 0 ? (
                        parsed.fields.map((field, idx) => (
                          <div
                            key={`${field.label}-${idx}`}
                            className={field.value.length > 60 ? "sm:col-span-2" : ""}
                          >
                            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                              {field.label}
                            </div>
                            <div className="text-xs sm:text-sm text-slate-800 mt-0.5 whitespace-pre-wrap break-words leading-relaxed">
                              {field.value}
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="sm:col-span-2 text-xs sm:text-sm text-slate-700 whitespace-pre-wrap">
                          {stripHtmlAndEntities(msg.Message)}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            }

            // Standard Email / Client Reply / Internal Note
            const { subject: msgSubject, body: cleanBody } = extractSubjectAndBody(msg.Message || "");

            if (isNote) {
              return (
                <div key={msg.Comm_ID} className="flex flex-col items-end">
                  <div className="text-[11px] text-slate-400 font-medium mb-1 px-1">
                    {timestamp} • Internal Note
                  </div>
                  <div className="max-w-[85%] rounded-2xl rounded-br-sm border border-amber-200 bg-amber-50/90 px-4 py-3 text-amber-950 shadow-2xs">
                    <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-700 mb-1">
                      <StickyNote size={11} /> Private Note
                    </div>
                    <div className="text-xs sm:text-sm whitespace-pre-wrap break-words leading-relaxed">
                      {cleanBody}
                    </div>
                  </div>
                </div>
              );
            }

            return (
              <div
                key={msg.Comm_ID}
                className={`flex flex-col ${isClient ? "items-start" : "items-end"}`}
              >
                <div className="text-[11px] text-slate-400 font-medium mb-1 px-1">
                  {timestamp} • {sender}
                </div>
                <div
                  className={`max-w-[88%] sm:max-w-[78%] rounded-2xl px-4 py-3 shadow-2xs ${
                    isClient
                      ? "bg-white border border-slate-200 text-slate-800 rounded-bl-sm"
                      : "bg-teal-700 text-white rounded-br-sm"
                  }`}
                >
                  {msgSubject && (
                    <div
                      className={`text-[11px] font-bold pb-1.5 mb-1.5 border-b ${
                        isClient
                          ? "border-slate-100 text-slate-500"
                          : "border-white/20 text-teal-100"
                      }`}
                    >
                      Subject: {msgSubject}
                    </div>
                  )}
                  <div className="text-xs sm:text-sm whitespace-pre-wrap break-words leading-relaxed">
                    {cleanBody}
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Bottom Reply Composer */}
      <div className="border-t border-slate-200 bg-white px-3.5 sm:px-4 py-3 shrink-0">
        {/* Mode Switcher + Quick Tools Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <div className="inline-flex rounded-lg bg-slate-100 p-0.5">
            <button
              type="button"
              disabled={!inquiry.Email}
              onClick={() => setComposerMode("email")}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold transition-colors cursor-pointer border-0 disabled:opacity-45 disabled:cursor-not-allowed ${
                composerMode === "email"
                  ? "bg-white text-teal-700 shadow-2xs"
                  : "bg-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              <Mail size={12} /> Reply Email
            </button>
            <button
              type="button"
              onClick={() => setComposerMode("note")}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold transition-colors cursor-pointer border-0 ${
                composerMode === "note"
                  ? "bg-white text-amber-800 shadow-2xs"
                  : "bg-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              <StickyNote size={12} /> Internal Note
            </button>
          </div>

          {/* Templates, Attachments & AI Draft Insert */}
          <div className="flex items-center gap-1.5">
            {composerMode === "email" && (
              <>
                {/* Quick Templates Dropdown */}
                <div className="relative" ref={templateMenuRef}>
                  <button
                    type="button"
                    onClick={() => setIsTemplateMenuOpen((o) => !o)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-xs font-semibold cursor-pointer"
                  >
                    <FileText size={12} />
                    <span className="hidden sm:inline">Templates</span>
                    <ChevronDown size={11} />
                  </button>

                  {isTemplateMenuOpen && (
                    <div className="absolute right-0 bottom-full mb-1.5 w-64 max-h-60 overflow-y-auto rounded-xl bg-white border border-slate-200 shadow-xl z-30 py-1">
                      <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-100">
                        Quick Email Templates
                      </div>
                      {templates.length === 0 ? (
                        <div className="px-3 py-4 text-xs text-slate-400 text-center">
                          No saved templates yet.
                        </div>
                      ) : (
                        templates.map((tpl) => (
                          <button
                            key={tpl.Template_ID}
                            type="button"
                            onClick={() => handleApplyTemplate(tpl)}
                            className="w-full text-left px-3 py-2 hover:bg-slate-50 transition-colors cursor-pointer bg-transparent border-0 block"
                          >
                            <div className="text-xs font-bold text-slate-800 truncate">
                              {tpl.Title}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate">
                              {tpl.Subject}
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>

                {/* File Attachment Picker */}
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) => handleFilesSelected(e.target.files)}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title="Attach files (up to 5 files, 8MB each)"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-xs font-semibold cursor-pointer"
                >
                  <Paperclip size={12} />
                  <span className="hidden sm:inline">Attach</span>
                </button>

                {/* Insert AI Draft */}
                <button
                  type="button"
                  onClick={handleInsertAiDraft}
                  disabled={isDraftingAI}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  <Sparkles size={12} />
                  <span>{pendingDraftForThread ? "Insert AI Draft" : "Generate AI"}</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Email Subject Line */}
        {composerMode === "email" && (
          <input
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Email subject..."
            className="w-full px-3 py-1.5 mb-2 rounded-lg border border-slate-200 bg-slate-50/60 focus:bg-white focus:border-teal-600 focus:outline-none text-xs font-medium text-slate-800"
          />
        )}

        {/* Attachment Chips */}
        {attachments.length > 0 && composerMode === "email" && (
          <div className="flex flex-wrap gap-1.5 mb-2">
            {attachments.map((att, idx) => (
              <span
                key={`${att.filename}-${idx}`}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 text-[11px] font-medium text-slate-700"
              >
                <Paperclip size={11} className="text-slate-400" />
                <span className="max-w-[140px] truncate">{att.filename}</span>
                <span className="text-slate-400">({formatBytes(att.size)})</span>
                <button
                  type="button"
                  aria-label={`Remove ${att.filename}`}
                  onClick={() => setAttachments((prev) => prev.filter((_, i) => i !== idx))}
                  className="text-slate-400 hover:text-red-600 bg-transparent border-0 p-0 cursor-pointer"
                >
                  <X size={11} />
                </button>
              </span>
            ))}
          </div>
        )}

        {/* Textarea + Send Button */}
        <div className="flex items-end gap-2">
          <textarea
            rows={composerMode === "email" ? 3 : 2}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey || (composerMode === "note" && !e.shiftKey))) {
                e.preventDefault();
                handleSubmit();
              }
            }}
            placeholder={
              composerMode === "email"
                ? `Write an email reply to ${firstName}... (⌘/Ctrl + Enter to send)`
                : "Log a private call summary or internal note... (Enter to save)"
            }
            className={`flex-1 px-3 py-2 rounded-xl border text-xs sm:text-sm focus:outline-none resize-none leading-relaxed ${
              composerMode === "note"
                ? "border-amber-200 bg-amber-50/40 focus:border-amber-400 focus:bg-amber-50/70"
                : "border-slate-200 bg-slate-50/50 focus:border-teal-600 focus:bg-white"
            }`}
          />
          <button
            type="button"
            disabled={isSending || !body.trim() || (composerMode === "email" && !subject.trim())}
            onClick={handleSubmit}
            className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-white border-0 cursor-pointer shrink-0 transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
              composerMode === "note"
                ? "bg-amber-600 hover:bg-amber-700"
                : "bg-teal-700 hover:bg-teal-800"
            }`}
          >
            {isSending ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <Send size={14} />
            )}
            <span>{composerMode === "note" ? "Log Note" : "Send"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
