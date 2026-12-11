"use client";

import { ArrowUpRight, Receipt, TrendingDown, TrendingUp } from "lucide-react";
import {
  formatCurrency,
  type FinanceSummaryMetrics,
} from "@/lib/finance-utils";

interface FinanceKpiStripProps {
  metrics: FinanceSummaryMetrics;
  onJumpToInvoices: () => void;
  onQuickLogExpense: () => void;
}

export default function FinanceKpiStrip({
  metrics,
  onJumpToInvoices,
  onQuickLogExpense,
}: FinanceKpiStripProps) {
  const isNegativeMargin = metrics.netMargin < 0;

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 mb-5">
      {/* 1. Total Revenue */}
      <div className="crm-card p-4 sm:p-5 flex flex-col justify-between gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Total Revenue (Paid &amp; Deposits)
          </span>
          <span className="w-7 h-7 rounded-lg bg-teal-50 text-teal-700 inline-flex items-center justify-center shrink-0">
            <TrendingUp size={15} />
          </span>
        </div>

        <div className="text-2xl sm:text-[26px] font-extrabold text-teal-700 tabular-nums tracking-tight">
          {formatCurrency(metrics.collectedRevenue)}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
          <span className="text-slate-500">
            {metrics.paidInvoiceCount === 0
              ? "No paid invoices yet"
              : `${metrics.paidInvoiceCount} paid/deposit ${
                  metrics.paidInvoiceCount === 1 ? "invoice" : "invoices"
                }`}
          </span>

          {metrics.pendingInvoiceCount > 0 ? (
            <button
              type="button"
              onClick={onJumpToInvoices}
              className={`inline-flex items-center gap-0.5 font-semibold cursor-pointer transition-colors ${
                metrics.overdueCount > 0
                  ? "text-red-600 hover:text-red-700"
                  : "text-amber-700 hover:text-amber-800"
              }`}
            >
              <span>
                {formatCurrency(metrics.pendingBalance)}{" "}
                {metrics.overdueCount > 0 ? "overdue/pending" : "pending"}
              </span>
              <ArrowUpRight size={13} />
            </button>
          ) : (
            <span className="text-emerald-600 font-semibold">All settled</span>
          )}
        </div>
      </div>

      {/* 2. Total Expenses */}
      <div className="crm-card p-4 sm:p-5 flex flex-col justify-between gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Total Expenses
          </span>
          <span className="w-7 h-7 rounded-lg bg-rose-50 text-rose-700 inline-flex items-center justify-center shrink-0">
            <Receipt size={15} />
          </span>
        </div>

        <div className="text-2xl sm:text-[26px] font-extrabold text-red-700 tabular-nums tracking-tight">
          {formatCurrency(metrics.totalExpenses)}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
          <span className="text-slate-500 truncate">
            {metrics.expenseCount === 0
              ? "No studio expenses logged"
              : `${metrics.expenseCount} ${
                  metrics.expenseCount === 1 ? "entry" : "entries"
                }${
                  metrics.topExpenseCategory
                    ? ` • Top: ${metrics.topExpenseCategory}`
                    : ""
                }`}
          </span>

          {metrics.expenseCount === 0 && (
            <button
              type="button"
              onClick={onQuickLogExpense}
              className="font-semibold text-teal-700 hover:text-teal-800 cursor-pointer shrink-0"
            >
              + Log first
            </button>
          )}
        </div>
      </div>

      {/* 3. Net Margin */}
      <div className="crm-card p-4 sm:p-5 flex flex-col justify-between gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Net Margin
          </span>
          <span
            className={`w-7 h-7 rounded-lg inline-flex items-center justify-center shrink-0 ${
              isNegativeMargin
                ? "bg-red-50 text-red-700"
                : "bg-emerald-50 text-emerald-700"
            }`}
          >
            {isNegativeMargin ? <TrendingDown size={15} /> : <TrendingUp size={15} />}
          </span>
        </div>

        <div
          className={`text-2xl sm:text-[26px] font-extrabold tabular-nums tracking-tight ${
            isNegativeMargin ? "text-red-700" : "text-emerald-700"
          }`}
        >
          {formatCurrency(metrics.netMargin)}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
          <span className="text-slate-500">Revenue minus logged expenses</span>
          {metrics.marginPercent !== null ? (
            <span
              className={`px-2 py-0.5 rounded-full font-bold tabular-nums text-[11px] ${
                isNegativeMargin
                  ? "bg-red-50 text-red-700"
                  : "bg-emerald-50 text-emerald-700"
              }`}
            >
              {metrics.marginPercent}% margin
            </span>
          ) : (
            <span className="text-slate-400 font-medium">—</span>
          )}
        </div>
      </div>
    </div>
  );
}
