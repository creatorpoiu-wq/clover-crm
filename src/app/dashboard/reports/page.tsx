"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Download,
  TrendingUp,
  BarChart3,
  Package,
  DollarSign,
  Target,
  CalendarClock,
  ArrowUpRight,
} from "lucide-react";

type PeriodKey = "all" | "this_month" | "this_quarter" | "this_year";

interface ReportData {
  period: PeriodKey;
  valueByStage: { label: string; value: number; count: number }[];
  sourceBreakdown: { label: string; count: number }[];
  leadSourceRoi: {
    source: string;
    inquiries: number;
    booked: number;
    conversionPct: number;
    bookedRevenue: number;
  }[];
  serviceBreakdown: { label: string; count: number; value?: number }[];
  packagePopularity: { label: string; count: number }[];
  monthlyTrend: { month: string; revenue: number; expenses: number }[];
  overallStats: {
    total: number;
    booked: number;
    lost: number;
    totalValue: number;
    collectedRevenue: number;
    pendingRevenue: number;
    totalExpenses: number;
    netProfit: number;
    profitMarginPct: number;
    avgDealSize: number;
    avgBookingLeadDays: number | null;
  };
  rawData: any[];
}

const PERIOD_OPTIONS: { id: PeriodKey; label: string }[] = [
  { id: "all", label: "All Time" },
  { id: "this_year", label: "This Year" },
  { id: "this_quarter", label: "This Quarter" },
  { id: "this_month", label: "This Month" },
];

export default function ReportsPage() {
  const [period, setPeriod] = useState<PeriodKey>("all");
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/reports?period=${period}`)
      .then((res) => res.json())
      .then((resData) => {
        if (resData.success) setData(resData);
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, [period]);

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(val || 0);

  const handleExportCSV = () => {
    if (!data || !data.rawData || data.rawData.length === 0) return;
    const headers = Object.keys(data.rawData[0]);
    const escapeCsvCell = (raw: any) => {
      const val = raw === null || raw === undefined ? "" : String(raw);
      return /[",\r\n]/.test(val) ? `"${val.replace(/"/g, '""')}"` : val;
    };
    const csvContent = [
      headers.map(escapeCsvCell).join(","),
      ...data.rawData.map((row) => headers.map((h) => escapeCsvCell(row[h])).join(",")),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `clover-report-${period}-${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const stats = data?.overallStats;
  const totalInquiries = stats?.total || 0;
  const conversionPct = totalInquiries > 0 ? Math.round(((stats?.booked || 0) / totalInquiries) * 100) : 0;

  const maxMonthlyVal = Math.max(
    1,
    ...(data?.monthlyTrend || []).flatMap((m) => [m.revenue, m.expenses])
  );

  return (
    <div className="animate-fade-in space-y-6">
      {/* Header & Period Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="page-title !mb-1">Reports &amp; Studio Analytics</h1>
          <p className="page-subtitle !mb-0">
            Track profit &amp; loss, lead source ROI, conversion velocity, and service demand.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200/80">
            {PERIOD_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPeriod(opt.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border-0 cursor-pointer transition-all ${
                  period === opt.id
                    ? "bg-white text-slate-900 shadow-xs"
                    : "bg-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleExportCSV}
            disabled={!data?.rawData?.length}
            className="btn btn-primary !py-2 !px-3.5 text-xs inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <Download size={15} /> Export CSV
          </button>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="crm-card p-5 h-28 animate-pulse bg-slate-100/70" />
          ))}
        </div>
      ) : (
        <>
          {/* Executive KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="crm-card p-5">
              <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-400">
                <span>Net Profit (P&amp;L)</span>
                <DollarSign size={15} className="text-emerald-600" />
              </div>
              <div
                className={`text-2xl sm:text-3xl font-extrabold mt-2 tabular-nums ${
                  (stats?.netProfit || 0) >= 0 ? "text-emerald-700" : "text-red-600"
                }`}
              >
                {formatCurrency(stats?.netProfit || 0)}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                {formatCurrency(stats?.collectedRevenue || 0)} rev •{" "}
                {formatCurrency(stats?.totalExpenses || 0)} exp ({stats?.profitMarginPct || 0}% margin)
              </div>
            </div>

            <div className="crm-card p-5">
              <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-400">
                <span>Booking Conversion</span>
                <Target size={15} className="text-teal-700" />
              </div>
              <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-2 tabular-nums">
                {conversionPct}%
              </div>
              <div className="text-xs text-slate-500 mt-1">
                {stats?.booked || 0} booked out of {totalInquiries} inquiries
              </div>
            </div>

            <div className="crm-card p-5">
              <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-400">
                <span>Avg Booked Deal</span>
                <TrendingUp size={15} className="text-indigo-600" />
              </div>
              <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-2 tabular-nums">
                {formatCurrency(stats?.avgDealSize || 0)}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                {formatCurrency(stats?.pendingRevenue || 0)} awaiting payment
              </div>
            </div>

            <div className="crm-card p-5 bg-slate-900 text-white border-slate-900">
              <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-400">
                <span>Total Pipeline Value</span>
                <CalendarClock size={15} className="text-teal-400" />
              </div>
              <div className="text-2xl sm:text-3xl font-extrabold text-white mt-2 tabular-nums">
                {formatCurrency(stats?.totalValue || 0)}
              </div>
              <div className="text-xs text-slate-300 mt-1">
                {stats?.avgBookingLeadDays !== null && stats?.avgBookingLeadDays !== undefined
                  ? `Avg ${stats.avgBookingLeadDays}d inquiry-to-event lead time`
                  : "All logged studio opportunities"}
              </div>
            </div>
          </div>

          {/* Monthly Revenue vs Expenses Trend + Pipeline Value */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Revenue vs Expenses 6-Month Chart */}
            <div className="lg:col-span-7 crm-card p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
                <div>
                  <h2 className="text-base font-bold text-slate-900 m-0">
                    Revenue vs. Expenses (6 Months)
                  </h2>
                  <p className="text-xs text-slate-500 m-0 mt-0.5">
                    Collected invoice payments compared against logged studio expenses.
                  </p>
                </div>
                <div className="flex items-center gap-3 text-xs font-semibold">
                  <span className="inline-flex items-center gap-1.5 text-slate-600">
                    <span className="w-2.5 h-2.5 rounded-sm bg-teal-600 inline-block" /> Revenue
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-slate-600">
                    <span className="w-2.5 h-2.5 rounded-sm bg-rose-400 inline-block" /> Expenses
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-6 gap-2 sm:gap-4 items-end h-52 pt-4">
                {(data?.monthlyTrend || []).map((m) => {
                  const revH = Math.max(4, Math.round((m.revenue / maxMonthlyVal) * 100));
                  const expH = Math.max(4, Math.round((m.expenses / maxMonthlyVal) * 100));
                  return (
                    <div key={m.month} className="flex flex-col items-center h-full justify-end gap-2">
                      <div className="w-full flex items-end justify-center gap-1.5 flex-1">
                        <div
                          title={`Revenue: ${formatCurrency(m.revenue)}`}
                          className="w-4 sm:w-6 rounded-t-md bg-teal-600 transition-all"
                          style={{ height: `${m.revenue > 0 ? revH : 3}%` }}
                        />
                        <div
                          title={`Expenses: ${formatCurrency(m.expenses)}`}
                          className="w-4 sm:w-6 rounded-t-md bg-rose-400 transition-all"
                          style={{ height: `${m.expenses > 0 ? expH : 3}%` }}
                        />
                      </div>
                      <div className="text-[11px] font-semibold text-slate-500">{m.month}</div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="text-slate-500">Want to log studio expenses or check unpaid invoices?</span>
                <Link
                  href="/dashboard/finance"
                  className="text-teal-700 font-semibold inline-flex items-center gap-1 hover:underline"
                >
                  Open Finance <ArrowUpRight size={13} />
                </Link>
              </div>
            </div>

            {/* Pipeline Value by Stage */}
            <div className="lg:col-span-5 crm-card p-5 sm:p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-bold text-slate-900 m-0 flex items-center gap-2">
                  <TrendingUp size={17} className="text-teal-700" /> Pipeline by Stage
                </h2>
                <Link
                  href="/dashboard/pipeline"
                  className="text-xs font-semibold text-teal-700 hover:underline"
                >
                  View Board
                </Link>
              </div>
              <div className="space-y-4">
                {(data?.valueByStage || []).length === 0 ? (
                  <p className="text-xs text-slate-500 py-6 text-center">
                    No inquiries found for this period.
                  </p>
                ) : (
                  (data?.valueByStage || []).map((item) => {
                    const maxVal = Math.max(1, ...(data?.valueByStage || []).map((v) => v.value || 0));
                    const pct = Math.min(100, Math.round(((item.value || 0) / maxVal) * 100));
                    return (
                      <div key={item.label}>
                        <div className="flex justify-between text-xs font-semibold text-slate-800 mb-1">
                          <span>
                            {item.label} <span className="text-slate-400">({item.count})</span>
                          </span>
                          <span className="tabular-nums">{formatCurrency(item.value)}</span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-teal-600"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Lead Source ROI Table */}
          <div className="crm-card p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900 m-0">
                  Lead Source ROI &amp; Conversion
                </h2>
                <p className="text-xs text-slate-500 m-0 mt-0.5">
                  See which channels bring in leads that actually convert into paid bookings.
                </p>
              </div>
              <Link
                href="/dashboard/marketing"
                className="text-xs font-semibold text-teal-700 inline-flex items-center gap-1 hover:underline"
              >
                Marketing Hub <ArrowUpRight size={13} />
              </Link>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[540px]">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-400">
                    <th className="py-2.5 pr-3">Lead Source</th>
                    <th className="py-2.5 px-3 text-right">Inquiries</th>
                    <th className="py-2.5 px-3 text-right">Booked</th>
                    <th className="py-2.5 px-3 text-right">Conversion %</th>
                    <th className="py-2.5 pl-3 text-right">Booked Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {(data?.leadSourceRoi || []).length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-xs text-slate-500">
                        No lead source data for this period.
                      </td>
                    </tr>
                  ) : (
                    (data?.leadSourceRoi || []).map((row) => (
                      <tr key={row.source} className="hover:bg-slate-50/70">
                        <td className="py-3 pr-3 font-semibold text-slate-900">{row.source}</td>
                        <td className="py-3 px-3 text-right tabular-nums text-slate-600">
                          {row.inquiries}
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums font-semibold text-emerald-700">
                          {row.booked}
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums">
                          <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-bold bg-teal-50 text-teal-800">
                            {row.conversionPct}%
                          </span>
                        </td>
                        <td className="py-3 pl-3 text-right tabular-nums font-bold text-slate-900">
                          {formatCurrency(row.bookedRevenue)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Service Popularity & Package Popularity */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="crm-card p-5 sm:p-6">
              <h2 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
                <BarChart3 size={17} className="text-teal-700" /> Service Demand
              </h2>
              <div className="divide-y divide-slate-100">
                {(data?.serviceBreakdown || []).map((item) => (
                  <div key={item.label} className="py-2.5 flex items-center justify-between text-sm">
                    <span className="font-medium text-slate-800">{item.label}</span>
                    <div className="flex items-center gap-3 tabular-nums">
                      {item.value ? (
                        <span className="text-xs text-slate-400">{formatCurrency(item.value)}</span>
                      ) : null}
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-800 text-xs font-bold">
                        {item.count}
                      </span>
                    </div>
                  </div>
                ))}
                {(data?.serviceBreakdown || []).length === 0 && (
                  <p className="text-xs text-slate-500 py-4">No service inquiries in this period.</p>
                )}
              </div>
            </div>

            <div className="crm-card p-5 sm:p-6">
              <h2 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
                <Package size={17} className="text-teal-700" /> Package Popularity
              </h2>
              <div className="divide-y divide-slate-100">
                {(data?.packagePopularity || []).map((item) => (
                  <div key={item.label} className="py-2.5 flex items-center justify-between text-sm">
                    <span className="font-medium text-slate-800">{item.label}</span>
                    <span className="px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 text-xs font-bold tabular-nums">
                      {item.count} {item.count === 1 ? "invoice" : "invoices"}
                    </span>
                  </div>
                ))}
                {(data?.packagePopularity || []).length === 0 && (
                  <p className="text-xs text-slate-500 py-4">No packages configured yet.</p>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
