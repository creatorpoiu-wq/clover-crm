"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Check,
  Code,
  Copy,
  Edit3,
  Eye,
  Inbox,
  LayoutGrid,
  Pause,
  Play,
  Plus,
  Trash2,
  TrendingUp,
  Users,
  Zap,
} from "lucide-react";

export interface MarketingPopupRecord {
  id: string;
  internal_name: string;
  headline: string;
  description?: string | null;
  image_url?: string | null;
  button_color?: string | null;
  layout?: string | null;
  delay_seconds?: number | null;
  active: boolean;
  view_count?: number | null;
  conversion_count?: number | null;
  created_at?: string;
}

interface MarketingPopupsPanelProps {
  popups: MarketingPopupRecord[];
  siteBaseUrl: string;
  togglingId: string | null;
  deletingId: string | null;
  onToggleActive: (popup: MarketingPopupRecord) => void;
  onDeletePopup: (popup: MarketingPopupRecord) => void;
  onCopySuccess: (msg: string) => void;
}

function formatConversionRate(views: number, leads: number): {
  label: string;
  pct: number;
  tone: "strong" | "normal" | "low" | "none";
} {
  if (views <= 0) {
    return { label: "—", pct: 0, tone: "none" };
  }
  const pct = (leads / views) * 100;
  const label = `${pct.toFixed(1)}%`;
  if (pct >= 5) return { label, pct, tone: "strong" };
  if (pct === 0) return { label, pct, tone: "low" };
  return { label, pct, tone: "normal" };
}

export default function MarketingPopupsPanel({
  popups,
  siteBaseUrl,
  togglingId,
  deletingId,
  onToggleActive,
  onDeletePopup,
  onCopySuccess,
}: MarketingPopupsPanelProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const totalViews = popups.reduce((sum, p) => sum + (Number(p.view_count) || 0), 0);
  const totalLeads = popups.reduce((sum, p) => sum + (Number(p.conversion_count) || 0), 0);
  const activeCount = popups.filter((p) => p.active).length;
  const pausedCount = popups.length - activeCount;
  const overallRate = formatConversionRate(totalViews, totalLeads);

  const handleCopyScript = (popupId: string, scriptTag: string) => {
    navigator.clipboard.writeText(scriptTag);
    setCopiedId(popupId);
    onCopySuccess("Popup embed script copied!");
    setTimeout(() => setCopiedId((prev) => (prev === popupId ? null : prev)), 2200);
  };

  if (popups.length === 0) {
    return (
      <div className="crm-card border-dashed border-2 border-slate-300 bg-slate-50/60 p-10 sm:p-14 text-center">
        <div className="w-14 h-14 rounded-2xl bg-teal-50 border border-teal-200/80 text-teal-700 flex items-center justify-center mx-auto mb-4">
          <LayoutGrid size={26} />
        </div>
        <h3 className="text-lg font-extrabold text-slate-900 mb-1">
          No website popups yet
        </h3>
        <p className="text-sm text-slate-500 max-w-md mx-auto mb-6">
          Create embedded website popups to capture visitor leads, tag them in Contacts, and grow your photography mailing list automatically.
        </p>
        <Link
          href="/dashboard/marketing/popups/new"
          className="btn btn-primary inline-flex items-center gap-2"
        >
          <Plus size={16} /> Create Your First Popup
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Compact 3-Stat Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="crm-card p-4 sm:p-5 flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 m-0">
              Total Popup Views
            </p>
            <p className="text-2xl font-extrabold text-slate-900 tabular-nums mt-1 mb-0">
              {totalViews.toLocaleString()}
            </p>
            <p className="text-[11px] text-slate-400 mt-1 mb-0">
              {overallRate.tone !== "none"
                ? `${overallRate.label} avg conversion rate`
                : "Awaiting first website views"}
            </p>
          </div>
          <span className="w-8 h-8 rounded-lg bg-slate-100 text-slate-600 inline-flex items-center justify-center shrink-0">
            <Eye size={16} />
          </span>
        </div>

        <div className="crm-card p-4 sm:p-5 flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 m-0">
              Total Leads Captured
            </p>
            <p className="text-2xl font-extrabold text-emerald-700 tabular-nums mt-1 mb-0">
              {totalLeads.toLocaleString()}
            </p>
            <p className="text-[11px] text-slate-400 mt-1 mb-0">
              Synced to Contacts &amp; Newsletter
            </p>
          </div>
          <span className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 inline-flex items-center justify-center shrink-0">
            <TrendingUp size={16} />
          </span>
        </div>

        <div className="crm-card p-4 sm:p-5 flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 m-0">
              Active Popups
            </p>
            <p className="text-2xl font-extrabold text-teal-700 tabular-nums mt-1 mb-0">
              {activeCount}{" "}
              <span className="text-sm font-semibold text-slate-400">
                / {popups.length}
              </span>
            </p>
            <p className="text-[11px] text-slate-400 mt-1 mb-0">
              {pausedCount > 0
                ? `${pausedCount} paused`
                : "All popups live on site"}
            </p>
          </div>
          <span className="w-8 h-8 rounded-lg bg-teal-50 text-teal-700 inline-flex items-center justify-center shrink-0">
            <LayoutGrid size={16} />
          </span>
        </div>
      </div>

      {/* Popup Cards List */}
      <div className="space-y-4">
        {popups.map((popup) => {
          const views = Number(popup.view_count) || 0;
          const leads = Number(popup.conversion_count) || 0;
          const conv = formatConversionRate(views, leads);
          const scriptTag = `<script src="${siteBaseUrl}/api/popups/widget/${popup.id}"></script>`;
          const isCopied = copiedId === popup.id;
          const isBusy = togglingId === popup.id || deletingId === popup.id;

          return (
            <article
              key={popup.id}
              className={`crm-card overflow-hidden transition-all ${
                popup.active
                  ? "bg-white border-slate-200 hover:border-slate-300"
                  : "bg-slate-50/70 border-slate-200/80 opacity-90"
              }`}
            >
              <div className="p-5 space-y-4">
                {/* Card Header: Title, Status, Delay & Primary Controls */}
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                  <div className="flex items-start gap-3.5 min-w-0">
                    {popup.image_url ? (
                      <img
                        src={popup.image_url}
                        alt=""
                        className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0 hidden sm:block"
                      />
                    ) : (
                      <div
                        className="w-12 h-12 rounded-xl border border-slate-200 shrink-0 hidden sm:flex items-center justify-center text-white font-bold text-sm"
                        style={{
                          backgroundColor: popup.button_color || "#0f172a",
                        }}
                      >
                        {(popup.internal_name || "P").slice(0, 1).toUpperCase()}
                      </div>
                    )}

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-extrabold text-slate-900 truncate m-0">
                          {popup.internal_name}
                        </h3>
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                            popup.active
                              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                              : "bg-slate-100 text-slate-600 border-slate-200"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              popup.active ? "bg-emerald-500" : "bg-slate-400"
                            }`}
                          />
                          {popup.active ? "Active" : "Paused"}
                        </span>
                        {typeof popup.delay_seconds === "number" && (
                          <span className="text-[11px] text-slate-400 font-medium">
                            {popup.delay_seconds}s delay
                          </span>
                        )}
                      </div>
                      <p className="text-xs sm:text-sm text-slate-500 mt-1 mb-0 truncate">
                        Headline: &ldquo;{popup.headline}&rdquo;
                      </p>
                    </div>
                  </div>

                  {/* Quick Actions: Pause/Activate, Edit, Delete */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onToggleActive(popup)}
                      title={popup.active ? "Pause popup" : "Activate popup"}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 ${
                        popup.active
                          ? "bg-white border-slate-200 text-slate-700 hover:bg-amber-50 hover:border-amber-300 hover:text-amber-800"
                          : "bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100"
                      }`}
                    >
                      {popup.active ? (
                        <>
                          <Pause size={13} /> Pause
                        </>
                      ) : (
                        <>
                          <Play size={13} /> Activate
                        </>
                      )}
                    </button>

                    <Link
                      href={`/dashboard/marketing/popups/${popup.id}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-teal-700 text-white text-xs font-semibold transition-colors"
                    >
                      <Edit3 size={13} /> Edit
                    </Link>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onDeletePopup(popup)}
                      title="Delete popup"
                      aria-label={`Delete ${popup.internal_name}`}
                      className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-red-200 bg-red-50/70 hover:bg-red-600 text-red-600 hover:text-white transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {/* Metrics & Embed Snippet Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-[auto_1fr] gap-4 pt-3.5 border-t border-slate-100 items-center">
                  {/* 3 Conversion Metrics */}
                  <div className="grid grid-cols-3 gap-4 sm:gap-6">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 m-0">
                        Views
                      </p>
                      <p className="text-lg font-extrabold text-slate-900 tabular-nums mt-0.5 mb-0">
                        {views.toLocaleString()}
                      </p>
                    </div>

                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 m-0">
                        Leads Captured
                      </p>
                      <p className="text-lg font-extrabold text-emerald-700 tabular-nums mt-0.5 mb-0">
                        {leads.toLocaleString()}
                      </p>
                    </div>

                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 m-0">
                        Conversion %
                      </p>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span
                          className={`text-lg font-extrabold tabular-nums ${
                            conv.tone === "strong"
                              ? "text-emerald-700"
                              : conv.tone === "low"
                                ? "text-amber-600"
                                : "text-slate-800"
                          }`}
                        >
                          {conv.label}
                        </span>
                        {conv.tone === "low" && (
                          <span className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-[10px] font-bold text-amber-800">
                            Low
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Embed Script + One-Click Copy */}
                  <div className="min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 inline-flex items-center gap-1">
                        <Code size={11} /> Embed Script
                      </span>
                    </div>
                    <div className="flex items-stretch rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                      <input
                        type="text"
                        readOnly
                        value={scriptTag}
                        onClick={(e) => {
                          (e.target as HTMLInputElement).select();
                          handleCopyScript(popup.id, scriptTag);
                        }}
                        aria-label={`Embed script for ${popup.internal_name}`}
                        className="flex-1 min-w-0 px-3 py-2 bg-transparent text-xs font-mono text-slate-700 outline-none cursor-pointer"
                      />
                      <button
                        type="button"
                        onClick={() => handleCopyScript(popup.id, scriptTag)}
                        className={`px-3.5 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0 ${
                          isCopied
                            ? "bg-emerald-600 text-white"
                            : "bg-slate-900 hover:bg-teal-700 text-white"
                        }`}
                      >
                        {isCopied ? <Check size={13} /> : <Copy size={13} />}
                        {isCopied ? "Copied!" : "Copy Script"}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Connected Lead Workflow Footer */}
              <div className="px-5 py-2.5 bg-slate-50/90 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 font-semibold">
                <span className="truncate">
                  Captured leads tagged:{" "}
                  <code className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-700 font-semibold">
                    Popup: {popup.internal_name}
                  </code>
                </span>
                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  <Link
                    href="/dashboard/contacts"
                    className="inline-flex items-center gap-1 hover:text-teal-700 transition-colors"
                  >
                    <Users size={11} /> View Contacts
                  </Link>
                  <Link
                    href="/dashboard/hub"
                    className="inline-flex items-center gap-1 hover:text-teal-700 transition-colors"
                  >
                    <Inbox size={11} /> Inbox &amp; Hub
                  </Link>
                  <Link
                    href="/dashboard/automations"
                    className="inline-flex items-center gap-1 hover:text-teal-700 transition-colors"
                  >
                    <Zap size={11} /> Automations
                  </Link>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
