"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  Users,
  Folder,
  FileText,
  CheckSquare,
  Calendar,
  DollarSign,
  FileSignature,
  Bell,
  TrendingUp,
  Briefcase,
  ArrowRight,
  Plus,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import DashboardModals from "@/components/DashboardModals";

interface DashboardData {
  activeCount: number;
  totalValue: number;
  activeRemindersCount: number;
  stageCounts: { stage: string; count: number }[];
  monthlyData?: { month: string; year: number; revenue: number; leads: number }[];
}

type ModalKind =
  | "project"
  | "invoice"
  | "contract"
  | "contact"
  | "questionnaire"
  | "quote"
  | "session"
  | null;

const STAGE_BADGE_MAP: Record<string, string> = {
  "New Inquiry": "badge-blue",
  "Discovery/Consultation": "badge-purple",
  "Proposal Drafted": "badge",
  "Proposal Sent": "badge-orange",
  "Negotiation/Revision": "badge-orange",
  Booked: "badge-green",
  "Contract Signed": "badge-green",
  "Lost/Archived": "badge-red",
};

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [companyName, setCompanyName] = useState("");
  const [activeModal, setActiveModal] = useState<ModalKind>(null);
  const [dateMeta, setDateMeta] = useState({ greeting: "Welcome back", date: "" });

  const fetchDashboardData = useCallback(() => {
    fetch("/api/dashboard", { cache: "no-store" })
      .then((res) => res.json())
      .then((resData) => {
        if (resData.success) {
          setData(resData);
        }
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const now = new Date();
    const hour = now.getHours();
    const greeting =
      hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
    const date = now.toLocaleDateString("en-US", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });
    setDateMeta({ greeting, date });

    fetchDashboardData();

    fetch("/api/settings", { cache: "no-store" })
      .then((r) => r.json())
      .then((res) => {
        if (res.config?.companyName) setCompanyName(res.config.companyName);
      })
      .catch(() => {});
  }, [fetchDashboardData]);

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(val);

  if (loading) {
    return (
      <div className="space-y-5 animate-fade-in">
        <div className="h-14 w-64 rounded-lg bg-slate-200/70 animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-24 rounded-xl bg-white border border-slate-200 animate-pulse"
            />
          ))}
        </div>
        <div className="h-72 rounded-xl bg-white border border-slate-200 animate-pulse" />
      </div>
    );
  }

  const totalStagesCount = (data?.stageCounts || []).reduce(
    (sum, s) => sum + s.count,
    0
  );

  const quickActions: {
    key: Exclude<ModalKind, null>;
    label: string;
    icon: React.ComponentType<{ size?: number; strokeWidth?: number }>;
  }[] = [
    { key: "project", label: "Project", icon: Folder },
    { key: "contact", label: "Contact", icon: Users },
    { key: "invoice", label: "Invoice", icon: DollarSign },
    { key: "contract", label: "Contract", icon: FileSignature },
    { key: "quote", label: "Quote", icon: FileText },
    { key: "questionnaire", label: "Questionnaire", icon: CheckSquare },
    { key: "session", label: "Session", icon: Calendar },
  ];

  return (
    <div className="animate-fade-in flex flex-col gap-6 min-w-0">
      {/* Page Header */}
      <div className="page-header mb-0">
        <div>
          <h1 className="page-title">
            {dateMeta.greeting}
            {companyName ? `, ${companyName}` : ""}
          </h1>
          {dateMeta.date && <p className="page-subtitle">{dateMeta.date}</p>}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveModal("project")}
            className="btn btn-primary"
          >
            <Plus size={16} aria-hidden="true" />
            New Project
          </button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="crm-card p-4 sm:p-5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Pipeline Value
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
              {formatCurrency(data?.totalValue || 0)}
            </div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
            <TrendingUp size={19} aria-hidden="true" />
          </div>
        </div>

        <div className="crm-card p-4 sm:p-5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Active Inquiries
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
              {data?.activeCount || 0}
            </div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
            <Briefcase size={19} aria-hidden="true" />
          </div>
        </div>

        <div className="crm-card p-4 sm:p-5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Active Reminders
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
              {data?.activeRemindersCount || 0}
            </div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
            <Bell size={19} aria-hidden="true" />
          </div>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        {/* Left 2 Columns */}
        <div className="lg:col-span-2 space-y-5 min-w-0">
          {/* Revenue Trend */}
          <section className="crm-card p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
              <div>
                <h2 className="text-[15px] font-semibold text-slate-900 m-0">
                  Revenue Trend
                </h2>
                <p className="text-xs text-slate-500 mt-0.5 mb-0">
                  Trailing & projected deal value by event month
                </p>
              </div>
              <Link
                href="/dashboard/reports"
                className="text-xs font-semibold text-teal-700 hover:text-teal-800 inline-flex items-center gap-1"
              >
                Full reports <ArrowRight size={13} aria-hidden="true" />
              </Link>
            </div>

            {data?.monthlyData && data.monthlyData.length > 0 ? (
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.monthlyData}
                    margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="#f1f5f9"
                    />
                    <XAxis
                      dataKey="month"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 12, fill: "#64748b" }}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 12, fill: "#64748b" }}
                      tickFormatter={(value) => `$${value}`}
                    />
                    <Tooltip
                      cursor={{ fill: "#f8fafc" }}
                      contentStyle={{
                        borderRadius: "8px",
                        border: "1px solid #e5e7eb",
                        boxShadow: "0 4px 12px rgba(15, 23, 42, 0.08)",
                        fontSize: 12,
                      }}
                      formatter={(value: any) => [
                        formatCurrency(Number(value) || 0),
                        "Estimated Value",
                      ]}
                    />
                    <Bar
                      dataKey="revenue"
                      fill="#0f766e"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={36}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="text-center py-12 px-4 bg-slate-50/80 rounded-lg border border-dashed border-slate-200">
                <p className="text-sm text-slate-500 mb-3">
                  No revenue data to display yet.
                </p>
                <Link
                  href="/dashboard/finance"
                  className="text-sm font-semibold text-teal-700 hover:text-teal-800"
                >
                  Set up invoices & payments
                </Link>
              </div>
            )}
          </section>

          {/* Pipeline Breakdown (formerly Recent Projects) */}
          <section className="crm-card p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-[15px] font-semibold text-slate-900 m-0">
                  Projects by Stage
                </h2>
                <p className="text-xs text-slate-500 mt-0.5 mb-0">
                  Distribution across your active workspace
                </p>
              </div>
              <Link
                href="/dashboard/pipeline"
                className="text-xs font-semibold text-teal-700 hover:text-teal-800 inline-flex items-center gap-1"
              >
                Open board <ArrowRight size={13} aria-hidden="true" />
              </Link>
            </div>

            {data?.stageCounts && data.stageCounts.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {data.stageCounts.map((s) => {
                  const pct =
                    totalStagesCount > 0
                      ? Math.round((s.count / totalStagesCount) * 100)
                      : 0;
                  const badgeClass = STAGE_BADGE_MAP[s.stage] || "badge";
                  return (
                    <div
                      key={s.stage}
                      className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-4"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span className="text-sm font-medium text-slate-900 truncate">
                            {s.stage}
                          </span>
                          <span className="text-xs font-semibold text-slate-500 tabular-nums shrink-0">
                            {s.count} {s.count === 1 ? "project" : "projects"} ({pct}%)
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-teal-600 transition-all duration-300"
                            style={{ width: `${Math.max(pct, 4)}%` }}
                          />
                        </div>
                      </div>
                      <span className={`badge ${badgeClass} shrink-0 hidden sm:inline-flex`}>
                        {s.stage}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="py-8 text-center text-sm text-slate-500">
                No active projects yet.
              </div>
            )}
          </section>
        </div>

        {/* Right Column — Quick Actions */}
        <aside className="lg:col-span-1 space-y-5 min-w-0">
          <section className="crm-card p-5">
            <h2 className="text-[15px] font-semibold text-slate-900 mb-3.5 mt-0">
              Create New
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2.5">
              {quickActions.map((act) => {
                const Icon = act.icon;
                return (
                  <button
                    key={act.key}
                    type="button"
                    onClick={() => setActiveModal(act.key)}
                    className="action-tile"
                  >
                    <Icon size={18} strokeWidth={1.75} />
                    <span>{act.label}</span>
                  </button>
                );
              })}
            </div>
          </section>
        </aside>
      </div>

      <DashboardModals
        modalType={activeModal}
        onClose={() => {
          setActiveModal(null);
          fetchDashboardData();
        }}
      />
    </div>
  );
}
