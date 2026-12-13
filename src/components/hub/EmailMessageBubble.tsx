"use client";

import React, { useState } from "react";
import { Bot, ChevronDown, ChevronUp, Mail, Sparkles, CheckCheck } from "lucide-react";
import { ParsedEmailMessage } from "@/utils/inquiryParser";

interface EmailMessageBubbleProps {
  parsed: ParsedEmailMessage;
  isOutbound: boolean;
  senderLabel: string;
  timestamp?: string;
  openedAt?: string | null;
  openCount?: number;
}

export default function EmailMessageBubble({
  parsed,
  isOutbound,
  senderLabel,
  timestamp,
  openedAt,
  openCount,
}: EmailMessageBubbleProps) {
  // Show full email contents by default so emails are never truncated unexpectedly
  const [expanded, setExpanded] = useState(true);

  const showCollapsed = parsed.isCollapsible && !expanded;

  const badgeIcon = parsed.isAiSent ? (
    <Bot size={11} className="shrink-0" />
  ) : parsed.isAutoReply ? (
    <Sparkles size={11} className="shrink-0" />
  ) : (
    <Mail size={11} className="shrink-0" />
  );

  // Editorial styling: crisp white card for inbound client emails, refined deep charcoal/slate-teal editorial card for outgoing studio/auto-reply emails
  const containerClasses = isOutbound
    ? parsed.isAutoReply
      ? "bg-[#FAF9F6] border border-[#E6E3DC] text-[#1C1D22] rounded-2xl rounded-br-sm"
      : "bg-[#1C1D22] border border-[#1C1D22] text-white rounded-2xl rounded-br-sm"
    : "bg-white border border-[#E6E3DC] text-[#1C1D22] rounded-2xl rounded-bl-sm";

  const isDarkSurface = isOutbound && !parsed.isAutoReply;

  const channelPillClasses = isDarkSurface
    ? "bg-white/12 text-white/90 border-white/15"
    : parsed.isAutoReply
      ? "bg-[#EEF4F0] text-[#3F624D] border-[#D3E3D8]"
      : "bg-slate-100 text-[#4B4E57] border-slate-200/80";

  return (
    <div
      className={`flex flex-col w-full min-w-0 ${
        isOutbound ? "items-end" : "items-start"
      }`}
    >
      <div className={`w-full max-w-[92%] sm:max-w-[78%] shadow-2xs overflow-hidden ${containerClasses}`}>
        {/* Clean Bubble Header (Channel Pill + Sender + Timestamp) */}
        <div
          className={`px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 border-b ${
            isDarkSurface ? "border-white/12 bg-white/[0.03]" : "border-[#ECE9E2] bg-[#FAF9F6]/70"
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold border ${channelPillClasses}`}
            >
              {badgeIcon}
              <span>{parsed.channelLabel}</span>
            </span>
            <span
              className={`text-xs font-semibold truncate ${
                isDarkSurface ? "text-white/90" : "text-[#1C1D22]"
              }`}
            >
              {senderLabel}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isOutbound && openedAt && (
              <span
                title={`Opened on ${new Date(openedAt).toLocaleString()}`}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                  isDarkSurface
                    ? "bg-emerald-500/20 text-emerald-200 border-emerald-400/30"
                    : "bg-emerald-50 text-emerald-700 border-emerald-200"
                }`}
              >
                <CheckCheck size={11} />
                Opened{openCount && openCount > 1 ? ` ×${openCount}` : ""}
              </span>
            )}
            {timestamp && (
              <span
                className={`text-[11px] font-medium shrink-0 ${
                  isDarkSurface ? "text-white/60" : "text-[#7C7F87]"
                }`}
              >
                {timestamp}
              </span>
            )}
          </div>
        </div>

        {/* Visually Separated Email Subject */}
        {parsed.subject && (
          <div
            className={`px-4 py-2 border-b ${
              isDarkSurface
                ? "border-white/10 bg-white/[0.04]"
                : "border-[#F0EDE6] bg-white"
            }`}
          >
            <div
              className={`text-[10px] font-bold uppercase tracking-[0.06em] ${
                isDarkSurface ? "text-white/55" : "text-[#7C7F87]"
              }`}
            >
              Subject
            </div>
            <div
              className={`text-xs sm:text-[13px] font-semibold mt-0.5 break-words leading-snug ${
                isDarkSurface ? "text-white" : "text-[#1C1D22]"
              }`}
            >
              {parsed.subject}
            </div>
          </div>
        )}

        {/* Formatted Greeting + Paragraphs */}
        <div className="px-4 py-3 text-xs sm:text-sm leading-relaxed break-words">
          {showCollapsed ? (
            <p
              className={`m-0 whitespace-pre-wrap ${
                isDarkSurface ? "text-white/90" : "text-[#2D3039]"
              }`}
            >
              {parsed.previewBody}
            </p>
          ) : (
            <div className="space-y-2.5">
              {parsed.greeting && (
                <p
                  className={`m-0 font-medium ${
                    isDarkSurface ? "text-white" : "text-[#1C1D22]"
                  }`}
                >
                  {parsed.greeting}
                </p>
              )}
              {parsed.paragraphs.length > 0 ? (
                parsed.paragraphs.map((para, idx) => (
                  <p
                    key={idx}
                    className={`m-0 whitespace-pre-wrap ${
                      isDarkSurface ? "text-white/90" : "text-[#2D3039]"
                    }`}
                  >
                    {para}
                  </p>
                ))
              ) : (
                !parsed.greeting && (
                  <p
                    className={`m-0 whitespace-pre-wrap ${
                      isDarkSurface ? "text-white/90" : "text-[#2D3039]"
                    }`}
                  >
                    {parsed.fullBody}
                  </p>
                )
              )}
            </div>
          )}

          {/* Expand / Collapse Toggle for Longer Emails */}
          {parsed.isCollapsible && (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className={`mt-3 inline-flex items-center gap-1 text-[11.5px] font-semibold bg-transparent border-0 p-0 cursor-pointer transition-colors ${
                isDarkSurface
                  ? "text-teal-300 hover:text-teal-200"
                  : "text-teal-700 hover:text-teal-900"
              }`}
            >
              {expanded ? (
                <>
                  <ChevronUp size={13} />
                  <span>Collapse</span>
                </>
              ) : (
                <>
                  <ChevronDown size={13} />
                  <span>Show full email</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
