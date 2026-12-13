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
  MessageSquare,
  ChevronDown,
} from "lucide-react";
import {
  HubInquiry,
  formatOutboundSenderLabel,
  getServiceBadgeStyle,
  isInboundSender,
  stripHtmlAndEntities,
} from "@/lib/hub-utils";
import { parseEmailMessage, parseInquiryMessage } from "@/utils/inquiryParser";
import InquirySummaryCard from "@/components/hub/InquirySummaryCard";
import EmailMessageBubble from "@/components/hub/EmailMessageBubble";

export interface EmailAttachmentPayload {
  filename: string;
  content: string; // base64
  contentType: string;
  size: number;
}

interface HubConversationProps {
  inquiry: HubInquiry;
  companyName?: string;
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
  onSendSmsReply?: (message: string) => Promise<boolean>;
  onLogInternalNote: (note: string) => Promise<boolean>;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function HubConversation({
  inquiry,
  companyName,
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
  onSendSmsReply,
  onLogInternalNote,
}: HubConversationProps) {
  const [composerMode, setComposerMode] = useState<"email" | "sms" | "note">(
    inquiry.Email ? "email" : inquiry.Phone ? "sms" : "note"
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
    } else if (composerMode === "sms") {
      if (!onSendSmsReply) return;
      const ok = await onSendSmsReply(body.trim());
      if (ok) {
        setBody("");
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
      <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-5 space-y-4 bg-[#FAF9F6]/60">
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
            const lowerSender = sender.trim().toLowerCase();
            const isNote = lowerSender.includes("note");
            const isOutbound =
              !isNote && !isInboundSender(sender, companyName, msg.Message);

            const timestamp = msg.Last_Contact_Date
              ? new Date(msg.Last_Contact_Date).toLocaleString([], {
                  dateStyle: "medium",
                  timeStyle: "short",
                })
              : "";

            // 1. Structured Inquiry Summary Card for incoming form submissions
            if (!isNote && !isOutbound) {
              const parsedInquiry = parseInquiryMessage(msg.Message, {
                type: msg.type,
                fallbackService: inquiry.Service_Type,
                fallbackEventDate: inquiry.Event_Date,
                fallbackLeadSource: inquiry.Lead_Source,
              });

              if (parsedInquiry.isInquiry) {
                return (
                  <InquirySummaryCard
                    key={msg.Comm_ID}
                    parsed={parsedInquiry}
                    sender={inquiry.Contact_Name || sender}
                    timestamp={timestamp}
                  />
                );
              }
            }

            // 2. Private Internal Note
            if (isNote) {
              const cleanNote = stripHtmlAndEntities(msg.Message || "");
              return (
                <div key={msg.Comm_ID} className="flex flex-col items-end">
                  <div className="text-[11px] text-[#7C7F87] font-medium mb-1 px-1">
                    {timestamp} • Internal Note
                  </div>
                  <div className="max-w-[90%] sm:max-w-[78%] rounded-2xl rounded-br-sm border border-amber-200/90 bg-amber-50/90 px-4 py-3 text-amber-950 shadow-2xs">
                    <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-700 mb-1">
                      <StickyNote size={11} /> Private Note
                    </div>
                    <div className="text-xs sm:text-sm whitespace-pre-wrap break-words leading-relaxed">
                      {cleanNote}
                    </div>
                  </div>
                </div>
              );
            }

            // 2.5. Live SMS Message Bubble
            const rawMsgText = String(msg.Message || "").trim();
            if (rawMsgText.startsWith("[SMS]")) {
              const smsBody = rawMsgText.replace(/^\[SMS\]\s*/i, "");
              const displaySender = isOutbound
                ? formatOutboundSenderLabel(sender, companyName)
                : inquiry.Contact_Name || sender;
              return (
                <div
                  key={msg.Comm_ID}
                  className={`flex flex-col ${isOutbound ? "items-end" : "items-start"}`}
                >
                  <div className="text-[11px] text-[#7C7F87] font-medium mb-1 px-1 flex items-center gap-1.5">
                    <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9.5px] font-bold uppercase">
                      SMS
                    </span>
                    <span>
                      {displaySender} {timestamp ? `• ${timestamp}` : ""}
                    </span>
                  </div>
                  <div
                    className={`max-w-[90%] sm:max-w-[75%] rounded-2xl px-4 py-2.5 shadow-2xs text-xs sm:text-sm whitespace-pre-wrap break-words leading-relaxed ${
                      isOutbound
                        ? "bg-teal-700 text-white rounded-br-sm"
                        : "bg-white border border-[#E6E3DC] text-[#1C1D22] rounded-bl-sm"
                    }`}
                  >
                    {smsBody}
                  </div>
                </div>
              );
            }

            // 3. Formatted Outgoing, Automated, or Synced Email Bubble
            const parsedEmail = parseEmailMessage(msg.Message, sender, {
              channel: msg.channel,
              subject: msg.subject,
            });

            if (parsedEmail.isEmail || isOutbound) {
              const displaySender = isOutbound
                ? formatOutboundSenderLabel(sender, companyName)
                : inquiry.Contact_Name || sender;
              return (
                <EmailMessageBubble
                  key={msg.Comm_ID}
                  parsed={parsedEmail}
                  isOutbound={isOutbound}
                  senderLabel={displaySender}
                  timestamp={timestamp}
                  openedAt={msg.openedAt || null}
                  openCount={msg.openCount || 0}
                />
              );
            }

            // 4. Plain Client Message Bubble
            const cleanPlain = stripHtmlAndEntities(msg.Message || "");
            return (
              <div key={msg.Comm_ID} className="flex flex-col items-start">
                <div className="text-[11px] text-[#7C7F87] font-medium mb-1 px-1">
                  {timestamp} • {inquiry.Contact_Name || sender}
                </div>
                <div className="max-w-[90%] sm:max-w-[78%] rounded-2xl rounded-bl-sm bg-white border border-[#E6E3DC] px-4 py-3 text-[#1C1D22] shadow-2xs">
                  <div className="text-xs sm:text-sm whitespace-pre-wrap break-words leading-relaxed">
                    {cleanPlain}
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
              disabled={!inquiry.Phone}
              title={!inquiry.Phone ? "No phone number on file for this client" : `Send SMS to ${inquiry.Phone}`}
              onClick={() => setComposerMode("sms")}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold transition-colors cursor-pointer border-0 disabled:opacity-45 disabled:cursor-not-allowed ${
                composerMode === "sms"
                  ? "bg-white text-emerald-700 shadow-2xs"
                  : "bg-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              <MessageSquare size={12} /> SMS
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

        {/* SMS Recipient & Counter Bar */}
        {composerMode === "sms" && (
          <div className="flex items-center justify-between px-2.5 py-1.5 mb-2 rounded-lg bg-emerald-50/70 border border-emerald-200/80 text-[11px] text-emerald-900">
            <span>
              Twilio SMS to <strong>{inquiry.Phone || "No phone"}</strong>
            </span>
            <span className="font-mono text-emerald-700">
              {body.length} / 160 chars ({Math.max(1, Math.ceil(Math.max(1, body.length) / 160))} seg)
            </span>
          </div>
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
                : composerMode === "sms"
                ? `Text ${firstName} via Twilio SMS... (⌘/Ctrl + Enter to send)`
                : "Log a private call summary or internal note... (Enter to save)"
            }
            className={`flex-1 px-3 py-2 rounded-xl border text-xs sm:text-sm focus:outline-none resize-none leading-relaxed ${
              composerMode === "note"
                ? "border-amber-200 bg-amber-50/40 focus:border-amber-400 focus:bg-amber-50/70"
                : composerMode === "sms"
                ? "border-emerald-200 bg-emerald-50/30 focus:border-emerald-500 focus:bg-white"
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
                : composerMode === "sms"
                ? "bg-emerald-600 hover:bg-emerald-700"
                : "bg-teal-700 hover:bg-teal-800"
            }`}
          >
            {isSending ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <Send size={14} />
            )}
            <span>
              {composerMode === "note" ? "Log Note" : composerMode === "sms" ? "Send SMS" : "Send"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
