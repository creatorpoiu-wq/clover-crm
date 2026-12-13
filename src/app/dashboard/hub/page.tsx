"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import {
  RefreshCw,
  X,
  CheckCircle2,
  Send,
  ArrowLeft,
  Sparkles,
  Check,
  AlertCircle,
} from "lucide-react";
import HubThreadList, { ThreadFilter } from "@/components/hub/HubThreadList";
import HubEmptyState from "@/components/hub/HubEmptyState";
import HubConversation, { EmailAttachmentPayload } from "@/components/hub/HubConversation";
import HubContextPanel from "@/components/hub/HubContextPanel";
import {
  HubInquiry,
  getThreadMeta,
  formatRelativeTime,
} from "@/lib/hub-utils";

const READ_STORAGE_KEY = "clover_hub_read_at_v1";

export default function HubPage() {
  const [inquiries, setInquiries] = useState<HubInquiry[]>([]);
  const [companyName, setCompanyName] = useState<string>("");
  const [selectedInquiry, setSelectedInquiry] = useState<HubInquiry | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [templates, setTemplates] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Tabs & Triage Filters
  const [viewTab, setViewTab] = useState<"threads" | "drafts">("threads");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<ThreadFilter>("all");
  const [hideEmpty, setHideEmpty] = useState(true);
  const [groupByClient, setGroupByClient] = useState(false);
  const [showDesktopContext, setShowDesktopContext] = useState(true);
  const [showMobileContext, setShowMobileContext] = useState(false);
  const [lastReadAtMap, setLastReadAtMap] = useState<Record<number, number>>({});

  // Drafts
  const [drafts, setDrafts] = useState<any[]>([]);
  const [selectedDraft, setSelectedDraft] = useState<any | null>(null);
  const [isApproving, setIsApproving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isDraftingAI, setIsDraftingAI] = useState(false);
  const [isSendingReply, setIsSendingReply] = useState(false);

  // Sync
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState("");
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);

  // Toast
  const [toast, setToast] = useState<{ msg: string; err?: boolean } | null>(null);
  const showToast = (msg: string, err = false) => {
    setToast({ msg, err });
    setTimeout(() => setToast(null), 3000);
  };

  // Load persisted read timestamps
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = localStorage.getItem(READ_STORAGE_KEY);
      if (raw) setLastReadAtMap(JSON.parse(raw));
    } catch {
      // ignore storage errors
    }
  }, []);

  const markInquiryRead = useCallback((inquiryId: number) => {
    setLastReadAtMap((prev) => {
      const next = { ...prev, [inquiryId]: Date.now() };
      try {
        localStorage.setItem(READ_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const fetchInquiries = useCallback(async () => {
    try {
      const res = await fetch("/api/inquiries", { cache: "no-store" });
      const data = await res.json();
      if (data.success) {
        if (typeof data.companyName === "string" && data.companyName.trim()) {
          setCompanyName(data.companyName.trim());
        }
        const list: HubInquiry[] = data.inquiries || [];
        setInquiries(list);
        setSelectedInquiry((prev) =>
          prev ? list.find((i) => i.Inquiry_ID === prev.Inquiry_ID) || prev : null
        );
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchMessages = useCallback(async (inquiryId: number | string) => {
    try {
      const res = await fetch(`/api/communications?inquiryId=${inquiryId}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (data.success) {
        const sorted = (data.communications || []).sort(
          (a: any, b: any) =>
            new Date(a.Last_Contact_Date).getTime() -
            new Date(b.Last_Contact_Date).getTime()
        );
        setMessages(sorted);
      }
    } catch (err) {
      console.error(err);
    }
  }, []);

  const fetchDrafts = useCallback(async () => {
    try {
      const res = await fetch("/api/email-drafts", { cache: "no-store" });
      const data = await res.json();
      if (data.success) {
        setDrafts(data.drafts || []);
      }
    } catch (err) {
      console.error(err);
    }
  }, []);

  const fetchTemplates = useCallback(async () => {
    try {
      const res = await fetch("/api/templates");
      const data = await res.json();
      if (data.success) {
        setTemplates(data.templates || []);
      }
    } catch (err) {
      console.error(err);
    }
  }, []);

  const handleSync = useCallback(
    async (silent = false) => {
      if (!silent) {
        setIsSyncing(true);
        setSyncStatus("Syncing with Gmail...");
      }
      try {
        const res = await fetch("/api/gmail/sync", { method: "POST" });
        const data = await res.json();
        if (data.success) {
          setLastSyncAt(new Date().toISOString());
          if (!silent || data.count > 0) {
            const parts: string[] = [];
            if (data.count > 0) {
              parts.push(`Synced ${data.count} email${data.count === 1 ? "" : "s"}`);
              if (data.newLeadsCreated > 0) {
                parts.push(`${data.newLeadsCreated} new lead${data.newLeadsCreated === 1 ? "" : "s"}`);
              }
            } else {
              parts.push("Inbox up to date");
            }
            if (!silent && data.filteredNoiseCount > 0) {
              parts.push(`${data.filteredNoiseCount} automated/promo filtered`);
            }
            setSyncStatus(parts.join(" • "));
            fetchInquiries();
            if (selectedInquiry) fetchMessages(selectedInquiry.Inquiry_ID);
          }
        } else if (!silent) {
          setSyncStatus(`Sync failed: ${data.error}`);
        }
      } catch {
        if (!silent) setSyncStatus("Failed to sync.");
      } finally {
        if (!silent) {
          setIsSyncing(false);
          setTimeout(() => setSyncStatus(""), 5000);
        }
      }
    },
    [fetchInquiries, fetchMessages, selectedInquiry]
  );

  useEffect(() => {
    fetchInquiries();
    fetchDrafts();
    fetchTemplates();
    handleSync(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (selectedInquiry) {
      fetchMessages(selectedInquiry.Inquiry_ID);
      markInquiryRead(selectedInquiry.Inquiry_ID);
    }
  }, [selectedInquiry?.Inquiry_ID, fetchMessages, markInquiryRead]);

  // Support deep-linking from Notifications (?inquiryId=<id>) and Contacts (?contactId=<id>)
  useEffect(() => {
    if (typeof window === "undefined" || inquiries.length === 0) return;
    const params = new URLSearchParams(window.location.search);
    const inquiryIdParam = params.get("inquiryId");
    const contactIdParam = params.get("contactId");

    if (inquiryIdParam) {
      const targetInquiryId = Number(inquiryIdParam);
      if (Number.isFinite(targetInquiryId)) {
        const found = inquiries.find((i) => Number(i.Inquiry_ID) === targetInquiryId);
        if (found) {
          if (!found.Message || !found.Message.trim()) setHideEmpty(false);
          setViewTab("threads");
          setSelectedInquiry(found);
          window.history.replaceState({}, "", "/dashboard/hub");
          return;
        }
      }
    }

    if (!contactIdParam) return;
    const targetContactId = Number(contactIdParam);
    if (!Number.isFinite(targetContactId)) return;

    const matching = inquiries.filter((i) => Number(i.Contact_ID) === targetContactId);
    if (matching.length > 0) {
      const best =
        matching.find((m) => m.Message && m.Message.trim().length > 0) ||
        matching[0];
      if (!best.Message || !best.Message.trim()) {
        setHideEmpty(false);
      }
      setViewTab("threads");
      setSelectedInquiry(best);
      window.history.replaceState({}, "", "/dashboard/hub");
    }
  }, [inquiries]);

  const draftInquiryIds = useMemo(
    () => new Set<number>(drafts.map((d) => Number(d.Inquiry_ID)).filter(Number.isFinite)),
    [drafts]
  );

  const pendingDraftForSelected = useMemo(() => {
    if (!selectedInquiry) return null;
    return drafts.find((d) => Number(d.Inquiry_ID) === Number(selectedInquiry.Inquiry_ID)) || null;
  }, [drafts, selectedInquiry]);

  // Triage metrics for empty state & Jump to Next Unread
  const triageStats = useMemo(() => {
    const sorted = [...inquiries].sort((a, b) => {
      const tA = a.Last_Contact_Date ? new Date(a.Last_Contact_Date).getTime() : 0;
      const tB = b.Last_Contact_Date ? new Date(b.Last_Contact_Date).getTime() : 0;
      return tB - tA;
    });

    let unansweredCount = 0;
    let unreadCount = 0;
    let firstUnread: HubInquiry | null = null;
    let firstNeedsReply: HubInquiry | null = null;

    for (const inq of sorted) {
      const meta = getThreadMeta(inq, draftInquiryIds.has(inq.Inquiry_ID), lastReadAtMap, companyName);
      if (meta.needsReply) {
        unansweredCount++;
        if (!firstNeedsReply) firstNeedsReply = inq;
      }
      if (meta.isUnread) {
        unreadCount++;
        if (!firstUnread) firstUnread = inq;
      }
    }

    return {
      unansweredCount,
      unreadCount,
      nextTarget: firstUnread || firstNeedsReply || sorted.find((i) => i.Message?.trim()) || null,
    };
  }, [inquiries, draftInquiryIds, lastReadAtMap, companyName]);

  const handleSelectInquiry = (inq: HubInquiry) => {
    setSelectedInquiry(inq);
    setSelectedDraft(null);
    markInquiryRead(inq.Inquiry_ID);
  };

  const handleApproveDraft = async () => {
    if (!selectedDraft) return;
    setIsApproving(true);
    try {
      const sendRes = await fetch("/api/send-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contactId: selectedDraft.Inquiries?.Contact_ID || 0,
          email: selectedDraft.Inquiries?.Email,
          subject: selectedDraft.Subject,
          body: selectedDraft.Body,
        }),
      });

      if (sendRes.ok) {
        await fetch("/api/email-drafts", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ Draft_ID: selectedDraft.Draft_ID, Status: "sent" }),
        });

        await fetch("/api/communications", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            inquiryId: selectedDraft.Inquiry_ID,
            contactDate: new Date().toISOString(),
            contactBy: `${selectedDraft.Agents?.Name || "Assistant"} (AI)`,
            message: `[Email Sent by AI]\nSubject: ${selectedDraft.Subject}\n\n${selectedDraft.Body}`,
          }),
        });

        setSelectedDraft(null);
        fetchDrafts();
        fetchInquiries();
        showToast("AI draft approved and sent!");
      } else {
        const err = await sendRes.json().catch(() => ({}));
        showToast(err.error || "Failed to send email.", true);
      }
    } catch {
      showToast("Error sending draft.", true);
    } finally {
      setIsApproving(false);
    }
  };

  const handleDeleteThread = async () => {
    if (!selectedInquiry) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/inquiries?id=${selectedInquiry.Inquiry_ID}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setSelectedInquiry(null);
        setMessages([]);
        fetchInquiries();
        showToast("Thread deleted");
      } else {
        const data = await res.json().catch(() => ({}));
        showToast(data.error || "Failed to delete thread.", true);
      }
    } catch {
      showToast("Error deleting thread.", true);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleGenerateAiDraft = async () => {
    if (!selectedInquiry) return;
    setIsDraftingAI(true);
    try {
      const res = await fetch("/api/ai-draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inquiryId: selectedInquiry.Inquiry_ID }),
      });
      const data = await res.json();
      if (data.success) {
        await fetchDrafts();
        showToast("AI draft generated — click 'Insert into Reply' or review in AI Drafts.");
      } else {
        showToast(data.error || "Failed to generate AI draft.", true);
      }
    } catch {
      showToast("Error generating AI draft.", true);
    } finally {
      setIsDraftingAI(false);
    }
  };

  const handleSendEmailReply = async ({
    subject,
    body,
    attachments,
    usedDraftId,
  }: {
    subject: string;
    body: string;
    attachments: EmailAttachmentPayload[];
    usedDraftId?: number;
  }): Promise<boolean> => {
    if (!selectedInquiry) return false;
    setIsSendingReply(true);
    let createdCommId: number | null = null;
    try {
      const attachSuffix =
        attachments.length > 0
          ? `\n\n[Attachments: ${attachments.map((a) => a.filename).join(", ")}]`
          : "";

      const logRes = await fetch("/api/communications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inquiryId: selectedInquiry.Inquiry_ID,
          contactDate: new Date().toISOString(),
          contactBy: companyName || "Me",
          message: `[Email Sent]\nSubject: ${subject}\n\n${body}${attachSuffix}`,
        }),
      });
      const logData = await logRes.json().catch(() => ({}));
      createdCommId = logData?.commId || null;

      const res = await fetch("/api/send-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contactId: selectedInquiry.Contact_ID,
          subject,
          body,
          communicationId: createdCommId,
          attachments: attachments.map((a) => ({
            filename: a.filename,
            content: a.content,
            contentType: a.contentType,
          })),
        }),
      });

      if (!res.ok) {
        if (createdCommId) {
          fetch(`/api/communications?id=${createdCommId}`, { method: "DELETE" }).catch(() => {});
        }
        const err = await res.json().catch(() => ({}));
        showToast(err.error || "Failed to send email.", true);
        return false;
      }

      markInquiryRead(selectedInquiry.Inquiry_ID);

      // If this reply came from a pending AI draft, mark that draft as sent
      if (usedDraftId) {
        await fetch("/api/email-drafts", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ Draft_ID: usedDraftId, Status: "sent" }),
        });
        fetchDrafts();
      }

      await fetchMessages(selectedInquiry.Inquiry_ID);
      fetchInquiries();
      showToast("Email sent!");
      return true;
    } catch {
      if (createdCommId) {
        fetch(`/api/communications?id=${createdCommId}`, { method: "DELETE" }).catch(() => {});
      }
      showToast("Network error while sending email.", true);
      return false;
    } finally {
      setIsSendingReply(false);
    }
  };

  const handleSendSmsReply = async (message: string): Promise<boolean> => {
    if (!selectedInquiry) return false;
    setIsSendingReply(true);
    try {
      const res = await fetch("/api/sms/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contactId: selectedInquiry.Contact_ID,
          inquiryId: selectedInquiry.Inquiry_ID,
          to: selectedInquiry.Phone,
          body: message,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        showToast(json.error || "Failed to send SMS.", true);
        return false;
      }
      markInquiryRead(selectedInquiry.Inquiry_ID);
      await fetchMessages(selectedInquiry.Inquiry_ID);
      fetchInquiries();
      showToast("SMS sent!");
      return true;
    } catch {
      showToast("Network error while sending SMS.", true);
      return false;
    } finally {
      setIsSendingReply(false);
    }
  };

  const handleLogInternalNote = async (note: string): Promise<boolean> => {
    if (!selectedInquiry) return false;
    setIsSendingReply(true);
    try {
      const res = await fetch("/api/communications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inquiryId: selectedInquiry.Inquiry_ID,
          contactDate: new Date().toISOString(),
          contactBy: "Internal Note",
          message: note,
        }),
      });
      if (res.ok) {
        await fetchMessages(selectedInquiry.Inquiry_ID);
        fetchInquiries();
        showToast("Internal note saved");
        return true;
      }
      showToast("Failed to save note.", true);
      return false;
    } catch {
      showToast("Error saving note.", true);
      return false;
    } finally {
      setIsSendingReply(false);
    }
  };

  if (loading) {
    return (
      <div className="animate-fade-in flex flex-col gap-4 h-[calc(100dvh-164px)] lg:h-[calc(100dvh-108px)] min-h-[520px]">
        <div className="h-12 w-60 rounded-lg bg-slate-200/70 animate-pulse" />
        <div className="crm-card flex-1 grid grid-cols-1 md:grid-cols-[310px_1fr] overflow-hidden">
          <div className="border-r border-slate-200 p-3 space-y-2.5">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-20 rounded-xl bg-slate-100 animate-pulse" />
            ))}
          </div>
          <div className="hidden md:flex items-center justify-center">
            <div className="h-44 w-96 rounded-2xl bg-slate-100 animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fade-in flex flex-col gap-4 h-[calc(100dvh-164px)] lg:h-[calc(100dvh-108px)] min-h-[540px] min-w-0">
      {/* Top Page Header */}
      <div className="page-header mb-0">
        <div>
          <h1 className="page-title">Inbox &amp; Hub</h1>
          <p className="page-subtitle">
            Centralized client threads, Gmail sync, and AI drafts.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {syncStatus && (
            <span className="text-xs font-medium text-slate-500">{syncStatus}</span>
          )}
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => handleSync(false)}
            disabled={isSyncing}
          >
            <RefreshCw
              size={15}
              className={isSyncing ? "animate-spin" : ""}
              aria-hidden="true"
            />
            {isSyncing ? "Syncing..." : "Sync Gmail"}
          </button>
        </div>
      </div>

      {/* Main 3-Column Hub Shell */}
      <div className="crm-card flex flex-col md:flex-row flex-1 min-h-0 min-w-0 overflow-hidden relative">
        {/* Column 1: Searchable & Filterable Thread List */}
        <HubThreadList
          viewTab={viewTab}
          onChangeTab={(tab) => {
            setViewTab(tab);
            setSelectedInquiry(null);
            setSelectedDraft(null);
            if (tab === "drafts") fetchDrafts();
          }}
          inquiries={inquiries}
          drafts={drafts}
          selectedInquiry={selectedInquiry}
          selectedDraft={selectedDraft}
          onSelectInquiry={handleSelectInquiry}
          onSelectDraft={(draft) => {
            setSelectedDraft(draft);
            setSelectedInquiry(null);
          }}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          activeFilter={activeFilter}
          onFilterChange={setActiveFilter}
          hideEmpty={hideEmpty}
          onToggleHideEmpty={() => setHideEmpty((h) => !h)}
          groupByClient={groupByClient}
          onToggleGroupByClient={() => setGroupByClient((g) => !g)}
          lastReadAtMap={lastReadAtMap}
          draftInquiryIds={draftInquiryIds}
          companyName={companyName}
        />

        {/* Column 2 & Column 3: Active Thread + Context Panel OR Empty State OR AI Draft Review */}
        {viewTab === "threads" ? (
          selectedInquiry ? (
            <div className="flex-1 flex min-w-0 min-h-0 relative overflow-hidden">
              <HubConversation
                inquiry={selectedInquiry}
                companyName={companyName}
                messages={messages}
                templates={templates}
                pendingDraftForThread={pendingDraftForSelected}
                isDraftingAI={isDraftingAI}
                isDeleting={isDeleting}
                isSending={isSendingReply}
                showContextPanel={showDesktopContext || showMobileContext}
                onToggleContextPanel={() => {
                  if (typeof window !== "undefined" && window.innerWidth >= 1280) {
                    setShowDesktopContext((s) => !s);
                  } else {
                    setShowMobileContext((s) => !s);
                  }
                }}
                onBackMobile={() => {
                  setSelectedInquiry(null);
                  setShowMobileContext(false);
                }}
                onDeleteThread={handleDeleteThread}
                onGenerateAiDraft={handleGenerateAiDraft}
                onSendEmailReply={handleSendEmailReply}
                onSendSmsReply={handleSendSmsReply}
                onLogInternalNote={handleLogInternalNote}
              />

              {/* Column 3: Desktop Pinned Right Context Panel (xl+) */}
              {showDesktopContext && (
                <div className="hidden xl:flex min-h-0">
                  <HubContextPanel
                    inquiry={selectedInquiry}
                    messages={messages}
                    onClose={() => setShowDesktopContext(false)}
                  />
                </div>
              )}

              {/* Tablet / Small-Desktop Slide-Over Context Drawer (< xl) */}
              {showMobileContext && (
                <div
                  className="xl:hidden fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-[1px] flex justify-end"
                  onClick={() => setShowMobileContext(false)}
                >
                  <div
                    className="w-full max-w-[310px] h-full bg-white shadow-2xl flex flex-col"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <HubContextPanel
                      inquiry={selectedInquiry}
                      messages={messages}
                      onClose={() => setShowMobileContext(false)}
                    />
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="hidden md:flex flex-1 min-w-0 min-h-0">
              <HubEmptyState
                unansweredCount={triageStats.unansweredCount}
                unreadCount={triageStats.unreadCount}
                pendingDraftsCount={drafts.length}
                lastSyncLabel={lastSyncAt ? formatRelativeTime(lastSyncAt) : "Not synced yet"}
                isSyncing={isSyncing}
                hasJumpTarget={Boolean(triageStats.nextTarget)}
                onJumpToNextUnread={() => {
                  if (triageStats.nextTarget) {
                    handleSelectInquiry(triageStats.nextTarget);
                  }
                }}
                onOpenDraftsTab={() => {
                  setViewTab("drafts");
                  fetchDrafts();
                }}
                onSyncNow={() => handleSync(false)}
              />
            </div>
          )
        ) : selectedDraft ? (
          /* AI Draft Review Pane */
          <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-slate-50/40">
            <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200 bg-white flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  aria-label="Back to drafts"
                  onClick={() => setSelectedDraft(null)}
                  className="md:hidden inline-flex items-center justify-center w-8 h-8 -ml-1 rounded-lg text-slate-500 hover:bg-slate-100 bg-transparent border-0 cursor-pointer shrink-0"
                >
                  <ArrowLeft size={18} />
                </button>
                <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center shrink-0">
                  <Sparkles size={17} />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm sm:text-base font-bold text-slate-900 truncate m-0">
                    Review AI Draft
                  </h2>
                  <p className="text-xs text-slate-500 truncate m-0">
                    Drafted by {selectedDraft.Agents?.Name || "AI Assistant"}
                    {selectedDraft.Agents?.Role ? ` (${selectedDraft.Agents.Role})` : ""} for{" "}
                    <strong className="text-slate-700">
                      {selectedDraft.Inquiries?.Contact_Name || "Client"}
                    </strong>
                  </p>
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Subject
                </label>
                <input
                  type="text"
                  value={selectedDraft.Subject || ""}
                  onChange={(e) =>
                    setSelectedDraft({ ...selectedDraft, Subject: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white focus:border-teal-600 focus:outline-none text-sm font-medium text-slate-900"
                />
              </div>
              <div className="flex flex-col flex-1">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Message Body
                </label>
                <textarea
                  rows={12}
                  value={selectedDraft.Body || ""}
                  onChange={(e) =>
                    setSelectedDraft({ ...selectedDraft, Body: e.target.value })
                  }
                  className="w-full px-3.5 py-3 rounded-xl border border-slate-200 bg-white focus:border-teal-600 focus:outline-none text-sm text-slate-800 leading-relaxed resize-y"
                />
              </div>
            </div>

            <div className="px-4 sm:px-6 py-3.5 border-t border-slate-200 bg-white flex flex-wrap items-center justify-end gap-2.5 shrink-0">
              <button
                type="button"
                className="btn btn-outline text-xs"
                onClick={async () => {
                  await fetch(`/api/email-drafts?id=${selectedDraft.Draft_ID}`, {
                    method: "DELETE",
                  });
                  setSelectedDraft(null);
                  fetchDrafts();
                  showToast("Draft discarded");
                }}
              >
                <X size={14} /> Discard Draft
              </button>
              <button
                type="button"
                className="btn btn-primary text-xs"
                onClick={handleApproveDraft}
                disabled={isApproving}
              >
                <Send size={14} /> {isApproving ? "Sending..." : "Approve & Send"}
              </button>
            </div>
          </div>
        ) : (
          <div className="hidden md:flex flex-1 items-center justify-center p-8 bg-slate-50/40 text-center">
            <div className="max-w-sm">
              <CheckCircle2 size={40} className="mx-auto mb-3 text-emerald-500 opacity-75" />
              <h2 className="text-base font-bold text-slate-900 mb-1">
                {drafts.length > 0
                  ? `${drafts.length} AI draft${drafts.length === 1 ? "" : "s"} ready for review`
                  : "No pending AI drafts"}
              </h2>
              <p className="text-xs text-slate-500">
                {drafts.length > 0
                  ? "Select a draft on the left to review, edit, and send."
                  : "Open any thread in Active Threads and click AI Draft to compose a reply."}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Inline Toast */}
      {toast && (
        <div
          className={`fixed bottom-20 sm:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full shadow-lg text-xs font-semibold flex items-center gap-2 ${
            toast.err ? "bg-red-700 text-white" : "bg-slate-900 text-white"
          }`}
        >
          {toast.err ? (
            <AlertCircle size={14} />
          ) : (
            <Check size={14} className="text-emerald-400" />
          )}
          <span>{toast.msg}</span>
        </div>
      )}
    </div>
  );
}
