"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  Copy,
  Edit3,
  Eye,
  Mail,
  MailOpen,
  Megaphone,
  Plus,
  Search,
  Send,
  Users,
  X,
  Zap,
} from "lucide-react";
import {
  formatAudienceLabel,
  formatCampaignSubjectDisplay,
} from "@/lib/campaign-templates";
import CampaignPreviewModal from "./CampaignPreviewModal";

export interface MarketingCampaignRecord {
  id: string;
  name: string;
  subject: string;
  body_html?: string | null;
  audience_criteria?: { type?: string; value?: string | string[] } | null;
  status: string;
  sent_count?: number | null;
  open_count?: number | null;
  sent_at?: string | null;
}

type StatusFilter = "all" | "Sent" | "Draft";

interface MarketingCampaignsPanelProps {
  campaigns: MarketingCampaignRecord[];
  subscriberCount: number;
  onOpenNewsletterTab: () => void;
}

export default function MarketingCampaignsPanel({
  campaigns,
  subscriberCount,
  onOpenNewsletterTab,
}: MarketingCampaignsPanelProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [previewCampaign, setPreviewCampaign] =
    useState<MarketingCampaignRecord | null>(null);

  const summary = useMemo(() => {
    let sentCampaigns = 0;
    let draftCampaigns = 0;
    let totalRecipients = 0;
    let totalOpened = 0;

    campaigns.forEach((c) => {
      if (c.status === "Sent") {
        sentCampaigns += 1;
        const sent = Number(c.sent_count) || 0;
        const opened = Number(c.open_count) || 0;
        totalRecipients += sent;
        totalOpened += Math.min(opened, sent > 0 ? sent : opened);
      } else if (c.status === "Draft") {
        draftCampaigns += 1;
      }
    });

    const avgOpenRate =
      totalRecipients > 0
        ? Math.min(100, Math.round((totalOpened / totalRecipients) * 100))
        : null;

    return {
      total: campaigns.length,
      sentCampaigns,
      draftCampaigns,
      totalRecipients,
      avgOpenRate,
    };
  }, [campaigns]);

  const filteredCampaigns = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return campaigns.filter((c) => {
      if (statusFilter !== "all" && c.status !== statusFilter) return false;
      if (q) {
        const matchesName = (c.name || "").toLowerCase().includes(q);
        const matchesSubject = (c.subject || "").toLowerCase().includes(q);
        if (!matchesName && !matchesSubject) return false;
      }
      return true;
    });
  }, [campaigns, searchQuery, statusFilter]);

  if (campaigns.length === 0) {
    return (
      <div className="crm-card border-dashed border-2 border-slate-300 bg-slate-50/60 p-10 sm:p-14 text-center">
        <div className="w-14 h-14 rounded-2xl bg-teal-50 border border-teal-200/80 text-teal-700 flex items-center justify-center mx-auto mb-4">
          <Mail size={26} />
        </div>
        <h3 className="text-lg font-extrabold text-slate-900 mb-1">
          No email campaigns yet
        </h3>
        <p className="text-sm text-slate-500 max-w-md mx-auto mb-6">
          Reach your entire contact list or targeted pipeline stages and tags with personalized photography announcements.
        </p>
        <Link
          href="/dashboard/marketing/new"
          className="btn btn-primary inline-flex items-center gap-2"
        >
          <Plus size={16} /> Create Your First Campaign
        </Link>
      </div>
    );
  }

  const hasActiveFilter = searchQuery.trim() !== "" || statusFilter !== "all";

  return (
    <div className="space-y-5">
      {/* Slim 3-Stat Campaign Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="crm-card p-4 sm:p-5 flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 m-0">
              Total Campaigns
            </p>
            <p className="text-2xl font-extrabold text-slate-900 tabular-nums mt-1 mb-0">
              {summary.total}
            </p>
            <p className="text-[11px] text-slate-400 mt-1 mb-0">
              {summary.sentCampaigns} sent • {summary.draftCampaigns}{" "}
              {summary.draftCampaigns === 1 ? "draft" : "drafts"}
            </p>
          </div>
          <span className="w-8 h-8 rounded-lg bg-slate-100 text-slate-600 inline-flex items-center justify-center shrink-0">
            <Megaphone size={16} />
          </span>
        </div>

        <div className="crm-card p-4 sm:p-5 flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 m-0">
              Total Recipients
            </p>
            <p className="text-2xl font-extrabold text-teal-700 tabular-nums mt-1 mb-0">
              {summary.totalRecipients.toLocaleString()}
            </p>
            <p className="text-[11px] text-slate-400 mt-1 mb-0">
              Delivered across sent campaigns
            </p>
          </div>
          <span className="w-8 h-8 rounded-lg bg-teal-50 text-teal-700 inline-flex items-center justify-center shrink-0">
            <Send size={15} />
          </span>
        </div>

        <div className="crm-card p-4 sm:p-5 flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 m-0">
              Average Open Rate
            </p>
            <p className="text-2xl font-extrabold text-emerald-700 tabular-nums mt-1 mb-0">
              {summary.avgOpenRate !== null ? `${summary.avgOpenRate}%` : "—"}
            </p>
            <p className="text-[11px] text-slate-400 mt-1 mb-0">
              {summary.avgOpenRate !== null
                ? "Tracked across sent emails"
                : "Send a campaign to track opens"}
            </p>
          </div>
          <span className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 inline-flex items-center justify-center shrink-0">
            <MailOpen size={16} />
          </span>
        </div>
      </div>

      {/* Compact Search, Status Filter & Quick Shortcuts Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-3 rounded-xl bg-white border border-slate-200/90">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1 min-w-0">
          <div className="relative flex-1 min-w-0 max-w-sm">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search campaigns by name or subject…"
              className="w-full pl-8 pr-8 py-1.5 rounded-lg border border-slate-200 bg-slate-50/70 focus:bg-white text-xs text-slate-800 focus:border-teal-600 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear campaign search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X size={13} />
              </button>
            )}
          </div>

          <div
            role="group"
            aria-label="Filter campaigns by status"
            className="inline-flex items-center gap-1"
          >
            {(
              [
                { key: "all", label: "All", count: summary.total },
                { key: "Sent", label: "Sent", count: summary.sentCampaigns },
                { key: "Draft", label: "Draft", count: summary.draftCampaigns },
              ] as const
            ).map((pill) => {
              const active = statusFilter === pill.key;
              return (
                <button
                  key={pill.key}
                  type="button"
                  onClick={() => setStatusFilter(pill.key)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                    active
                      ? "bg-slate-900 text-white border-slate-900"
                      : "bg-white text-slate-600 border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <span>{pill.label}</span>
                  <span
                    className={`text-[10px] tabular-nums ${
                      active ? "text-white/75" : "text-slate-400"
                    }`}
                  >
                    {pill.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Connected Audience & Follow-Up Shortcuts */}
        <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-slate-500 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-slate-100">
          <button
            type="button"
            onClick={onOpenNewsletterTab}
            className="inline-flex items-center gap-1 hover:text-teal-700 transition-colors cursor-pointer"
          >
            <Users size={12} /> Newsletter ({subscriberCount})
          </button>
          <span className="text-slate-200">|</span>
          <Link
            href="/dashboard/contacts"
            className="inline-flex items-center gap-1 hover:text-teal-700 transition-colors"
          >
            Contacts
          </Link>
          <span className="text-slate-200">|</span>
          <Link
            href="/dashboard/automations"
            className="inline-flex items-center gap-1 hover:text-teal-700 transition-colors"
          >
            <Zap size={11} /> Automations
          </Link>
        </div>
      </div>

      {/* Filtered Empty State OR Campaign Cards */}
      {filteredCampaigns.length === 0 ? (
        <div className="crm-card p-8 text-center">
          <p className="text-sm font-semibold text-slate-700 mb-2">
            No campaigns match your search or status filter.
          </p>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setStatusFilter("all");
              }}
              className="btn btn-outline !py-1.5 !px-3.5 text-xs"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredCampaigns.map((campaign) => {
            const sentCount = Number(campaign.sent_count) || 0;
            const openCount = Number(campaign.open_count) || 0;
            const openRatePct =
              sentCount > 0
                ? Math.min(100, Math.round((openCount / sentCount) * 100))
                : null;
            const displaySubject = formatCampaignSubjectDisplay(campaign.subject);
            const audienceLabel = formatAudienceLabel(campaign.audience_criteria);

            return (
              <article
                key={campaign.id}
                className="crm-card overflow-hidden hover:border-slate-300 transition-colors"
              >
                <div className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    {/* Title, Status & Audience */}
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <h3 className="text-base font-extrabold text-slate-900 truncate m-0">
                        {campaign.name}
                      </h3>
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                          campaign.status === "Sent"
                            ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                            : campaign.status === "Draft"
                              ? "bg-amber-50 text-amber-800 border-amber-200"
                              : "bg-slate-100 text-slate-600 border-slate-200"
                        }`}
                      >
                        {campaign.status === "Sent" ? (
                          <CheckCircle2 size={11} />
                        ) : campaign.status === "Draft" ? (
                          <Edit3 size={11} />
                        ) : (
                          <Clock size={11} />
                        )}
                        {campaign.status}
                      </span>
                      <span className="text-[11px] text-slate-400 font-medium truncate">
                        {audienceLabel}
                      </span>
                    </div>

                    {/* Normalized Subject Line */}
                    <p className="text-xs sm:text-sm text-slate-600 truncate m-0">
                      <span className="text-slate-400 font-medium">Subject:</span>{" "}
                      &ldquo;{displaySubject}&rdquo;
                    </p>

                    {/* Sent Metrics Row with Explicit Open Rate % */}
                    {campaign.status === "Sent" && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 border-t border-slate-100 pt-3.5 mt-3.5">
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 m-0">
                            Sent To
                          </p>
                          <p className="text-sm font-extrabold text-slate-900 tabular-nums mt-0.5 mb-0">
                            {sentCount} {sentCount === 1 ? "contact" : "contacts"}
                          </p>
                        </div>

                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 m-0">
                            Opened
                          </p>
                          <p className="text-sm font-extrabold text-teal-700 tabular-nums mt-0.5 mb-0">
                            {openCount}
                          </p>
                        </div>

                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 m-0">
                            Open Rate
                          </p>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span
                              className={`text-sm font-extrabold tabular-nums ${
                                openRatePct !== null && openRatePct >= 40
                                  ? "text-emerald-700"
                                  : openRatePct === 0
                                    ? "text-amber-600"
                                    : "text-slate-800"
                              }`}
                            >
                              {openRatePct !== null
                                ? `${openRatePct}% open rate`
                                : "—"}
                            </span>
                          </div>
                        </div>

                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 m-0">
                            Sent At
                          </p>
                          <p className="text-xs font-medium text-slate-600 mt-1 mb-0 whitespace-nowrap">
                            {campaign.sent_at
                              ? `${new Date(
                                  campaign.sent_at
                                ).toLocaleDateString()} ${new Date(
                                  campaign.sent_at
                                ).toLocaleTimeString([], {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}`
                              : "—"}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Card Actions: Preview + Edit Draft / Duplicate */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setPreviewCampaign(campaign)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <Eye size={13} /> Preview
                    </button>

                    {campaign.status === "Draft" ? (
                      <Link
                        href={`/dashboard/marketing/new?draftId=${campaign.id}`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold transition-colors"
                      >
                        <Edit3 size={13} /> Edit Draft
                      </Link>
                    ) : (
                      <Link
                        href={`/dashboard/marketing/new?duplicateId=${campaign.id}`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-colors"
                      >
                        <Copy size={13} /> Duplicate
                      </Link>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Campaign Preview / Details Modal */}
      <CampaignPreviewModal
        campaign={previewCampaign}
        onClose={() => setPreviewCampaign(null)}
      />
    </div>
  );
}
