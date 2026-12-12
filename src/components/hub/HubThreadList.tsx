"use client";

import React, { useMemo } from "react";
import {
  Search,
  Sparkles,
  EyeOff,
  Eye,
  Layers,
  X,
  Bot,
} from "lucide-react";
import {
  HubInquiry,
  getSanitizedSnippet,
  getServiceBadgeStyle,
  getThreadMeta,
  parseFormSubmission,
  formatRelativeTime,
  stripHtmlAndEntities,
} from "@/lib/hub-utils";

export type ThreadFilter = "all" | "unread" | "needs_reply" | "forms";

interface HubThreadListProps {
  viewTab: "threads" | "drafts";
  onChangeTab: (tab: "threads" | "drafts") => void;
  inquiries: HubInquiry[];
  drafts: any[];
  selectedInquiry: HubInquiry | null;
  selectedDraft: any | null;
  onSelectInquiry: (inq: HubInquiry) => void;
  onSelectDraft: (draft: any) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  activeFilter: ThreadFilter;
  onFilterChange: (f: ThreadFilter) => void;
  hideEmpty: boolean;
  onToggleHideEmpty: () => void;
  groupByClient: boolean;
  onToggleGroupByClient: () => void;
  lastReadAtMap: Record<number, number>;
  draftInquiryIds: Set<number>;
  companyName?: string;
}

export default function HubThreadList({
  viewTab,
  onChangeTab,
  inquiries,
  drafts,
  selectedInquiry,
  selectedDraft,
  onSelectInquiry,
  onSelectDraft,
  searchQuery,
  onSearchChange,
  activeFilter,
  onFilterChange,
  hideEmpty,
  onToggleHideEmpty,
  groupByClient,
  onToggleGroupByClient,
  lastReadAtMap,
  draftInquiryIds,
  companyName,
}: HubThreadListProps) {
  const enrichedThreads = useMemo(() => {
    // Sort most recently contacted first, empty threads last
    const sorted = [...inquiries].sort((a, b) => {
      const timeA = a.Last_Contact_Date ? new Date(a.Last_Contact_Date).getTime() : 0;
      const timeB = b.Last_Contact_Date ? new Date(b.Last_Contact_Date).getTime() : 0;
      return timeB - timeA || b.Inquiry_ID - a.Inquiry_ID;
    });

    return sorted.map((inq) => {
      const hasPendingDraft = draftInquiryIds.has(inq.Inquiry_ID);
      const meta = getThreadMeta(inq, hasPendingDraft, lastReadAtMap, companyName);
      const parsed = parseFormSubmission(
        inq.Message,
        inq.Questionnaire_Data,
        inq.Event_Date,
        inq.Lead_Source
      );
      const snippet = getSanitizedSnippet(inq);
      const serviceBadge = getServiceBadgeStyle(inq.Service_Type);

      return {
        inq,
        meta,
        parsed,
        snippet,
        serviceBadge,
        groupedCount: 1,
      };
    });
  }, [inquiries, draftInquiryIds, lastReadAtMap, companyName]);

  const emptyCount = useMemo(
    () => enrichedThreads.filter((t) => !t.meta.hasMessages).length,
    [enrichedThreads]
  );

  const filterCounts = useMemo(() => {
    const base = hideEmpty
      ? enrichedThreads.filter((t) => t.meta.hasMessages || draftInquiryIds.has(t.inq.Inquiry_ID))
      : enrichedThreads;
    return {
      all: base.length,
      unread: base.filter((t) => t.meta.isUnread).length,
      needs_reply: base.filter((t) => t.meta.needsReply).length,
      forms: base.filter((t) => t.meta.isForm).length,
    };
  }, [enrichedThreads, hideEmpty, draftInquiryIds]);

  const visibleThreads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    let list = enrichedThreads.filter((item) => {
      if (hideEmpty && !item.meta.hasMessages && !draftInquiryIds.has(item.inq.Inquiry_ID)) {
        return false;
      }
      if (activeFilter === "unread" && !item.meta.isUnread) return false;
      if (activeFilter === "needs_reply" && !item.meta.needsReply) return false;
      if (activeFilter === "forms" && !item.meta.isForm) return false;

      if (q) {
        const haystack = [
          item.inq.Contact_Name,
          item.inq.Email,
          item.inq.Service_Type,
          item.parsed.venue,
          item.parsed.formTitle,
          item.snippet,
          stripHtmlAndEntities(item.inq.Message, true),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });

    if (groupByClient) {
      const seen = new Map<string, (typeof list)[number]>();
      for (const item of list) {
        const key = (item.inq.Contact_ID ? `c_${item.inq.Contact_ID}` : item.inq.Email || item.inq.Contact_Name || String(item.inq.Inquiry_ID)).toLowerCase();
        const existing = seen.get(key);
        if (!existing) {
          seen.set(key, { ...item, groupedCount: 1 });
        } else {
          existing.groupedCount += 1;
          if (item.meta.isUnread) existing.meta = { ...existing.meta, isUnread: true };
        }
      }
      list = Array.from(seen.values());
    }

    return list;
  }, [enrichedThreads, hideEmpty, activeFilter, searchQuery, groupByClient, draftInquiryIds]);

  const filteredDrafts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return drafts;
    return drafts.filter((d) => {
      const hay = [
        d.Inquiries?.Contact_Name,
        d.Inquiries?.Email,
        d.Subject,
        d.Body,
        d.Agents?.Name,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [drafts, searchQuery]);

  const hasSelection = Boolean(selectedInquiry || selectedDraft);

  return (
    <aside
      className={`w-full md:w-[300px] lg:w-[316px] shrink-0 border-b md:border-b-0 md:border-r border-slate-200 flex-col bg-white min-h-0 ${
        hasSelection ? "hidden md:flex" : "flex flex-1 md:flex-none"
      }`}
    >
      {/* Active Threads | AI Drafts Tabs */}
      <div className="flex border-b border-slate-200 shrink-0">
        <button
          type="button"
          onClick={() => onChangeTab("threads")}
          className={`flex-1 py-3 px-3 text-xs font-bold border-b-2 border-t-0 border-x-0 cursor-pointer transition-colors ${
            viewTab === "threads"
              ? "bg-white text-teal-700 border-teal-700"
              : "bg-slate-50/70 text-slate-500 border-transparent hover:text-slate-800"
          }`}
        >
          Active Threads
        </button>
        <button
          type="button"
          onClick={() => onChangeTab("drafts")}
          className={`flex-1 py-3 px-3 text-xs font-bold border-b-2 border-t-0 border-x-0 cursor-pointer transition-colors flex items-center justify-center gap-1.5 ${
            viewTab === "drafts"
              ? "bg-white text-teal-700 border-teal-700"
              : "bg-slate-50/70 text-slate-500 border-transparent hover:text-slate-800"
          }`}
        >
          AI Drafts
          {drafts.length > 0 && (
            <span className="bg-rose-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full leading-none tabular-nums">
              {drafts.length}
            </span>
          )}
        </button>
      </div>

      {/* Search + Quick Triage Filters */}
      <div className="p-2.5 border-b border-slate-100 space-y-2 shrink-0 bg-slate-50/40">
        <div className="relative">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={
              viewTab === "threads"
                ? "Search client, venue, service..."
                : "Search AI drafts..."
            }
            className="w-full pl-8 pr-7 py-1.5 rounded-lg border border-slate-200 bg-white focus:border-teal-600 focus:outline-none text-xs text-slate-800 placeholder:text-slate-400"
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => onSearchChange("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer bg-transparent border-0 p-0.5"
            >
              <X size={13} />
            </button>
          )}
        </div>

        {viewTab === "threads" && (
          <>
            {/* Quick Filter Chips */}
            <div className="flex items-center gap-1 overflow-x-auto pb-0.5 no-scrollbar">
              {(
                [
                  { id: "all", label: "All", count: filterCounts.all },
                  { id: "unread", label: "Unread", count: filterCounts.unread },
                  { id: "needs_reply", label: "Needs Reply", count: filterCounts.needs_reply },
                  { id: "forms", label: "Forms", count: filterCounts.forms },
                ] as const
              ).map((chip) => {
                const isActive = activeFilter === chip.id;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => onFilterChange(chip.id)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap border transition-colors cursor-pointer shrink-0 ${
                      isActive
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-white text-slate-600 border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <span>{chip.label}</span>
                    {chip.count > 0 && (
                      <span
                        className={`text-[10px] tabular-nums ${
                          isActive ? "text-slate-300" : "text-slate-400"
                        }`}
                      >
                        {chip.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Hygiene Controls: Hide Empty & Group by Client */}
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <button
                type="button"
                onClick={onToggleHideEmpty}
                className={`inline-flex items-center gap-1 text-[11px] font-medium cursor-pointer bg-transparent border-0 p-0 transition-colors ${
                  hideEmpty ? "text-teal-700" : "text-slate-500 hover:text-slate-800"
                }`}
                title="Toggle empty threads with no messages"
              >
                {hideEmpty ? <EyeOff size={12} /> : <Eye size={12} />}
                <span>
                  {hideEmpty
                    ? emptyCount > 0
                      ? `${emptyCount} empty hidden`
                      : "Empty hidden"
                    : "Showing empty"}
                </span>
              </button>

              <button
                type="button"
                onClick={onToggleGroupByClient}
                className={`inline-flex items-center gap-1 text-[11px] font-medium cursor-pointer bg-transparent border-0 p-0 transition-colors ${
                  groupByClient ? "text-teal-700 font-semibold" : "text-slate-500 hover:text-slate-800"
                }`}
                title="Group duplicate inquiries by client"
              >
                <Layers size={12} />
                <span>{groupByClient ? "Grouped" : "Group clients"}</span>
              </button>
            </div>
          </>
        )}
      </div>

      {/* Scrollable List */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {viewTab === "threads" ? (
          visibleThreads.length === 0 ? (
            <div className="text-center py-10 px-4">
              <p className="text-xs font-semibold text-slate-600 mb-1">No matching threads</p>
              <p className="text-[11px] text-slate-400">
                {searchQuery || activeFilter !== "all"
                  ? "Try clearing your search or switching filters."
                  : emptyCount > 0 && hideEmpty
                  ? `${emptyCount} project${emptyCount !== 1 ? "s" : ""} have no messages yet.`
                  : "Sync Gmail or wait for new client inquiries."}
              </p>
              {(searchQuery || activeFilter !== "all" || (emptyCount > 0 && hideEmpty)) && (
                <button
                  type="button"
                  onClick={() => {
                    onSearchChange("");
                    onFilterChange("all");
                    if (emptyCount > 0 && hideEmpty) onToggleHideEmpty();
                  }}
                  className="mt-3 text-xs font-semibold text-teal-700 hover:underline bg-transparent border-0 cursor-pointer"
                >
                  Reset filters
                </button>
              )}
            </div>
          ) : (
            visibleThreads.map(({ inq, meta, snippet, serviceBadge, groupedCount }) => {
              const isSelected = selectedInquiry?.Inquiry_ID === inq.Inquiry_ID;
              return (
                <button
                  key={inq.Inquiry_ID}
                  type="button"
                  onClick={() => onSelectInquiry(inq)}
                  className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer block ${
                    isSelected
                      ? "bg-teal-50/75 border-teal-200 shadow-2xs"
                      : meta.isUnread
                      ? "bg-white border-slate-200/80 hover:bg-slate-50/90"
                      : "bg-transparent border-transparent hover:bg-slate-50"
                  }`}
                >
                  {/* Row 1: Unread Dot + Client Name + Timestamp */}
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {meta.isUnread && (
                        <span
                          className="w-2 h-2 rounded-full bg-emerald-500 shrink-0"
                          title="Unread"
                        />
                      )}
                      <span
                        className={`text-[13px] truncate ${
                          meta.isUnread
                            ? "font-extrabold text-slate-950"
                            : "font-semibold text-slate-800"
                        }`}
                      >
                        {inq.Contact_Name || "Unknown Client"}
                      </span>
                      {groupedCount > 1 && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-600 shrink-0">
                          +{groupedCount - 1}
                        </span>
                      )}
                    </div>
                    {inq.Last_Contact_Date && (
                      <span className="text-[11px] text-slate-400 font-medium shrink-0 tabular-nums">
                        {formatRelativeTime(inq.Last_Contact_Date)}
                      </span>
                    )}
                  </div>

                  {/* Row 2: Color-coded Service Pill + Status Pill */}
                  <div className="flex items-center flex-wrap gap-1.5 mb-1.5">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border truncate max-w-[150px] ${serviceBadge.className}`}
                    >
                      {serviceBadge.label}
                    </span>

                    {meta.status === "ai_draft" && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200/80">
                        <Sparkles size={9} /> AI Draft Ready
                      </span>
                    )}
                    {meta.status === "needs_reply" && (
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200/80">
                        Needs Reply
                      </span>
                    )}
                    {meta.status === "replied" && (
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-500">
                        Replied
                      </span>
                    )}
                  </div>

                  {/* Row 3: Sanitized Single-Line Snippet */}
                  <p
                    className={`text-xs truncate m-0 leading-snug ${
                      meta.isUnread ? "text-slate-700 font-medium" : "text-slate-500"
                    }`}
                  >
                    {snippet}
                  </p>
                </button>
              );
            })
          )
        ) : filteredDrafts.length === 0 ? (
          <div className="text-center py-10 px-4">
            <Bot size={28} className="mx-auto mb-2 text-slate-300" />
            <p className="text-xs font-semibold text-slate-600 mb-0.5">No pending AI drafts</p>
            <p className="text-[11px] text-slate-400">
              Select any client thread and click &ldquo;Draft Reply&rdquo; to generate one.
            </p>
          </div>
        ) : (
          filteredDrafts.map((draft) => {
            const isSelected = selectedDraft?.Draft_ID === draft.Draft_ID;
            return (
              <button
                key={draft.Draft_ID}
                type="button"
                onClick={() => onSelectDraft(draft)}
                className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer block ${
                  isSelected
                    ? "bg-teal-50/75 border-teal-200 shadow-2xs"
                    : "bg-white border-slate-200/70 hover:bg-slate-50"
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-[13px] font-bold text-slate-900 truncate">
                    {draft.Inquiries?.Contact_Name || "Unknown Client"}
                  </span>
                  <span className="text-[11px] text-slate-400 shrink-0 tabular-nums">
                    {formatRelativeTime(draft.Created_At)}
                  </span>
                </div>
                <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200/80 mb-1.5">
                  <Sparkles size={10} /> {draft.Agents?.Name || "AI Assistant"}
                </div>
                <p className="text-xs text-slate-600 truncate m-0">
                  {stripHtmlAndEntities(draft.Subject || draft.Body || "", true)}
                </p>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}
