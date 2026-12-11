"use client";

import React, { useState, useEffect, useRef } from "react";
import { Clock, MessageSquare } from "lucide-react";
import InquirySummaryCard from "./InquirySummaryCard";
import MessageComposer from "./MessageComposer";
import { isFormSubmissionMessage, stripHtmlAndEntities } from "@/lib/hub-utils";

export interface PortalMessageItem {
  Comm_ID: number | string;
  Last_Contact_Date: string;
  Last_Contact_By: string;
  Message: string;
}

export interface MessagesViewProps {
  studioName: string;
  clientName: string;
  clientEmail?: string | null;
  clientPhone?: string | null;
  serviceType?: string | null;
  eventDate?: string | null;
  questionnaireData?: Record<string, any> | null;
  initialMessages?: PortalMessageItem[];
  onSendMessage?: (message: string) => Promise<boolean>;
  isSending?: boolean;
  responseSlaText?: string;
}

/** Realistic editorial sample data if MessagesView is rendered standalone */
export const SAMPLE_PORTAL_MESSAGES: PortalMessageItem[] = [
  {
    Comm_ID: "sample-1",
    Last_Contact_Date: "2026-11-10T20:18:00.000Z",
    Last_Contact_By: "Client",
    Message: [
      "Submitted form: Wedding Inquiry",
      "",
      "Service:",
      "Weddings",
      "",
      "Event Date:",
      "Oct 14, 2026",
      "",
      "Coverage:",
      "6 Hours",
      "",
      "Venue:",
      "Beach",
      "",
      "Notes:",
      "Make it look good",
      "",
      "Full Name:",
      "Clara & Julian Mercer",
      "",
      "Email:",
      "clara@example.com",
      "",
      "Phone:",
      "(555) 234-9876",
      "",
      "Referral Source:",
      "Instagram",
      "",
      "Style Config:",
      "Editorial, candid natural light",
    ].join("\n"),
  },
];

function formatBubbleTime(dateStr?: string | null): string {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function cleanMessageBody(raw: string): { subject?: string; body: string } {
  const cleaned = stripHtmlAndEntities(raw || "");
  const withoutTag = cleaned.replace(/^\[Email Sent(?: by AI)?\]\s*/i, "");
  const subjMatch = withoutTag.match(/^Subject:\s*([^\n]+)\n+([\s\S]*)$/i);
  if (subjMatch) {
    return {
      subject: subjMatch[1].trim(),
      body: subjMatch[2].trim(),
    };
  }
  return { body: withoutTag.trim() };
}

export default function MessagesView({
  studioName,
  clientName,
  clientEmail,
  clientPhone,
  serviceType,
  eventDate,
  questionnaireData,
  initialMessages,
  onSendMessage,
  isSending = false,
  responseSlaText = "Replies within 24h",
}: MessagesViewProps) {
  const [threadItems, setThreadItems] = useState<PortalMessageItem[]>(
    initialMessages ?? SAMPLE_PORTAL_MESSAGES
  );
  const [localSending, setLocalSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  // Sync whenever parent portal communications refresh
  useEffect(() => {
    if (initialMessages !== undefined) {
      setThreadItems(initialMessages);
    }
  }, [initialMessages]);

  // Filter out private internal studio notes so clients only see real conversation items
  const visibleMessages = threadItems.filter(
    (m) => !String(m.Last_Contact_By || "").toLowerCase().includes("note")
  );

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [visibleMessages.length]);

  const handleSend = async (text: string) => {
    const optimisticItem: PortalMessageItem = {
      Comm_ID: `temp-${Date.now()}`,
      Last_Contact_Date: new Date().toISOString(),
      Last_Contact_By: clientName || "Client",
      Message: text,
    };

    setThreadItems((prev) => [...prev, optimisticItem]);

    if (onSendMessage) {
      setLocalSending(true);
      try {
        const ok = await onSendMessage(text);
        if (!ok) {
          setThreadItems((prev) => prev.filter((item) => item.Comm_ID !== optimisticItem.Comm_ID));
        }
      } finally {
        setLocalSending(false);
      }
    }
  };

  return (
    <div className="animate-fade-in flex flex-col h-[calc(100dvh-168px)] lg:h-[calc(100dvh-96px)] min-h-[480px] font-sans">
      {/* Editorial Messages Header + SLA Pill */}
      <div className="mb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-2.5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1C1D22] m-0">
            Messages
          </h1>
          <p className="text-sm text-[#6B6E76] mt-0.5 mb-0">
            Direct conversation with {studioName || "your studio"}.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 self-start sm:self-auto px-3 py-1.5 rounded-full bg-[#EEF4F0] text-[#3F624D] text-xs font-medium shrink-0">
          <Clock size={13} aria-hidden="true" />
          <span>{responseSlaText}</span>
        </span>
      </div>

      {/* Main White Thread Card */}
      <div className="flex-1 min-h-0 flex flex-col rounded-2xl bg-white border border-[#E8E6E1] shadow-[0_1px_3px_rgba(28,29,34,0.03)] overflow-hidden">
        {/* Scrollable Message Stream */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-6 sm:py-8">
          <div className="max-w-[760px] mx-auto w-full space-y-6">
            {visibleMessages.length === 0 ? (
              <div className="py-16 text-center">
                <div className="w-11 h-11 rounded-2xl bg-[#FAF9F6] border border-[#E6E3DC] text-[#7C7F87] flex items-center justify-center mx-auto mb-3">
                  <MessageSquare size={20} />
                </div>
                <p className="text-sm font-medium text-[#1C1D22] mb-1">
                  Start the conversation
                </p>
                <p className="text-xs text-[#6B6E76] max-w-xs mx-auto m-0">
                  Share timeline updates, venue details, or questions directly with {studioName}.
                </p>
              </div>
            ) : (
              visibleMessages.map((msg) => {
                const sender = msg.Last_Contact_By || "";
                const isClient =
                  sender === clientName ||
                  sender.toLowerCase() === "client";
                const isForm = isFormSubmissionMessage(msg.Message);

                // Render Initial Inquiry / Submitted Form as compact editorial card
                if (isForm) {
                  return (
                    <div
                      key={msg.Comm_ID}
                      className="flex flex-col items-start sm:items-center"
                    >
                      <InquirySummaryCard
                        rawMessage={msg.Message}
                        questionnaireData={questionnaireData}
                        serviceType={serviceType}
                        eventDate={eventDate}
                        clientName={clientName}
                        clientEmail={clientEmail}
                        clientPhone={clientPhone}
                        timestamp={msg.Last_Contact_Date}
                      />
                    </div>
                  );
                }

                const { subject, body } = cleanMessageBody(msg.Message);

                return (
                  <div
                    key={msg.Comm_ID}
                    className={`flex flex-col ${isClient ? "items-end" : "items-start"}`}
                  >
                    <div className="text-[11px] text-[#7C7F87] mb-1.5 px-1 tabular-nums">
                      {isClient ? "You" : studioName} • {formatBubbleTime(msg.Last_Contact_Date)}
                    </div>

                    <div
                      className={`px-4 py-3 rounded-2xl max-w-[88%] sm:max-w-[74%] text-sm leading-relaxed whitespace-pre-wrap break-words ${
                        isClient
                          ? "bg-[#1C1D22] text-white rounded-br-sm"
                          : "bg-[#FAF9F6] border border-[#E6E3DC] text-[#1C1D22] rounded-bl-sm"
                      }`}
                    >
                      {subject && (
                        <div
                          className={`text-[11px] font-medium uppercase tracking-[0.05em] pb-1.5 mb-1.5 border-b ${
                            isClient
                              ? "border-white/15 text-white/70"
                              : "border-[#E6E3DC] text-[#7C7F87]"
                          }`}
                        >
                          {subject}
                        </div>
                      )}
                      {body}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={bottomRef} />
          </div>
        </div>

        {/* Interactive Bottom Composer */}
        <MessageComposer
          onSend={handleSend}
          isSending={isSending || localSending}
        />
      </div>
    </div>
  );
}
