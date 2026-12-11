"use client";

import React from "react";
import {
  Inbox,
  Bot,
  RefreshCw,
  ArrowRight,
  CheckCircle2,
  Sparkles,
} from "lucide-react";

interface HubEmptyStateProps {
  unansweredCount: number;
  unreadCount: number;
  pendingDraftsCount: number;
  lastSyncLabel: string;
  isSyncing: boolean;
  onJumpToNextUnread: () => void;
  onOpenDraftsTab: () => void;
  onSyncNow: () => void;
  hasJumpTarget: boolean;
}

export default function HubEmptyState({
  unansweredCount,
  unreadCount,
  pendingDraftsCount,
  lastSyncLabel,
  isSyncing,
  onJumpToNextUnread,
  onOpenDraftsTab,
  onSyncNow,
  hasJumpTarget,
}: HubEmptyStateProps) {
  return (
    <div className="flex-1 flex items-center justify-center p-6 sm:p-10 bg-slate-50/40">
      <div className="max-w-lg w-full text-center">
        <div className="w-12 h-12 rounded-2xl bg-teal-50 border border-teal-200/70 text-teal-700 flex items-center justify-center mx-auto mb-4">
          {unansweredCount === 0 && pendingDraftsCount === 0 ? (
            <CheckCircle2 size={24} />
          ) : (
            <Inbox size={24} />
          )}
        </div>

        <h2 className="text-lg font-extrabold text-slate-900 tracking-tight mb-1">
          {unansweredCount > 0
            ? `${unansweredCount} client inquir${unansweredCount === 1 ? "y" : "ies"} waiting for a reply`
            : "All caught up on client threads"}
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 mb-6">
          Select a thread from the left to view full context, or jump straight into your next inquiry.
        </p>

        {/* 3 Compact Triage Stat Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6 text-left">
          <div className="bg-white rounded-xl border border-slate-200/90 p-3.5 shadow-2xs">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-400">
              <span>Unanswered</span>
              <Inbox size={13} className="text-amber-600" />
            </div>
            <div className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">
              {unansweredCount}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {unreadCount > 0 ? `${unreadCount} unread` : "Needs reply"}
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenDraftsTab}
            className="bg-white rounded-xl border border-slate-200/90 hover:border-indigo-300 p-3.5 shadow-2xs text-left transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-400">
              <span>AI Drafts</span>
              <Bot size={13} className="text-indigo-600" />
            </div>
            <div className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">
              {pendingDraftsCount}
            </div>
            <div className="text-[11px] text-indigo-600 font-medium mt-0.5">
              {pendingDraftsCount > 0 ? "Review pending →" : "None pending"}
            </div>
          </button>

          <button
            type="button"
            onClick={onSyncNow}
            disabled={isSyncing}
            className="bg-white rounded-xl border border-slate-200/90 hover:border-teal-300 p-3.5 shadow-2xs text-left transition-colors cursor-pointer disabled:opacity-60"
          >
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-400">
              <span>Last Sync</span>
              <RefreshCw
                size={13}
                className={`text-teal-700 ${isSyncing ? "animate-spin" : ""}`}
              />
            </div>
            <div className="text-sm font-extrabold text-slate-900 mt-2 truncate">
              {isSyncing ? "Syncing..." : lastSyncLabel}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">Click to refresh Gmail</div>
          </button>
        </div>

        {/* Primary CTA */}
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          {hasJumpTarget ? (
            <button
              type="button"
              onClick={onJumpToNextUnread}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold shadow-xs transition-colors cursor-pointer border-0"
            >
              Jump to Next Unread <ArrowRight size={15} />
            </button>
          ) : (
            <button
              type="button"
              onClick={onSyncNow}
              disabled={isSyncing}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold shadow-xs transition-colors cursor-pointer border-0 disabled:opacity-60"
            >
              <RefreshCw size={15} className={isSyncing ? "animate-spin" : ""} />
              Check Gmail for New Inquiries
            </button>
          )}

          {pendingDraftsCount > 0 && (
            <button
              type="button"
              onClick={onOpenDraftsTab}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:border-indigo-300 text-slate-700 hover:text-indigo-700 text-sm font-semibold transition-colors cursor-pointer"
            >
              <Sparkles size={15} /> Review AI Drafts
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
