"use client";

import { useState, useMemo } from "react";
import {
  Calendar,
  Filter,
  Plus,
  Receipt,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { formatDate } from "@/lib/formatDate";
import { DatePicker } from "@/components/ui/DatePicker";
import {
  EXPENSE_PERIOD_OPTIONS,
  PHOTOGRAPHY_EXPENSE_CATEGORIES,
  formatCurrency,
  matchesExpensePeriod,
  resolveExpenseCategoryMeta,
  type ExpensePeriodFilter,
  type FinanceExpense,
} from "@/lib/finance-utils";

export interface ExpenseFormState {
  category: string;
  amount: string;
  date: string;
  description: string;
}

interface ExpensesSectionProps {
  expenses: FinanceExpense[];
  loading: boolean;
  showExpenseForm: boolean;
  expenseForm: ExpenseFormState;
  confirmDeleteId: string | null;
  onChangeExpenseForm: (next: ExpenseFormState) => void;
  onOpenExpenseForm: (presetCategory?: string) => void;
  onCloseExpenseForm: () => void;
  onSubmitExpense: (e: React.FormEvent) => void;
  onDeleteExpense: (id: number) => void;
}

export default function ExpensesSection({
  expenses,
  loading,
  showExpenseForm,
  expenseForm,
  confirmDeleteId,
  onChangeExpenseForm,
  onOpenExpenseForm,
  onCloseExpenseForm,
  onSubmitExpense,
  onDeleteExpense,
}: ExpensesSectionProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [periodFilter, setPeriodFilter] = useState<ExpensePeriodFilter>("all");

  const filteredExpenses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return expenses.filter((exp) => {
      const resolved = resolveExpenseCategoryMeta(exp.Category);
      if (categoryFilter !== "all" && resolved.value !== categoryFilter) {
        return false;
      }
      if (!matchesExpensePeriod(exp.Expense_Date, periodFilter)) {
        return false;
      }
      if (q) {
        const matchesDesc = (exp.Description || "").toLowerCase().includes(q);
        const matchesCat =
          (exp.Category || "").toLowerCase().includes(q) ||
          resolved.label.toLowerCase().includes(q);
        if (!matchesDesc && !matchesCat) return false;
      }
      return true;
    });
  }, [expenses, searchQuery, categoryFilter, periodFilter]);

  const filteredTotal = useMemo(
    () => filteredExpenses.reduce((sum, e) => sum + (Number(e.Amount) || 0), 0),
    [filteredExpenses]
  );

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    categoryFilter !== "all" ||
    periodFilter !== "all";

  const resetFilters = () => {
    setSearchQuery("");
    setCategoryFilter("all");
    setPeriodFilter("all");
  };

  return (
    <div>
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-bold text-slate-900 m-0">
              Logged Expenses
            </h3>
            {expenses.length > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-xs font-bold tabular-nums">
                {hasActiveFilters
                  ? `${filteredExpenses.length} of ${expenses.length}`
                  : expenses.length}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-0.5 m-0">
            Track gear, travel, crew, print fulfillment, and studio overhead against revenue.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onOpenExpenseForm()}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer w-full sm:w-auto shrink-0"
        >
          <Plus size={15} /> Log Expense
        </button>
      </div>

      {/* Inline Log Expense Form */}
      {showExpenseForm && (
        <form
          onSubmit={onSubmitExpense}
          className="mb-6 p-4 sm:p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
              New Studio Expense
            </span>
            <button
              type="button"
              onClick={onCloseExpenseForm}
              aria-label="Close expense form"
              className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
            <div className="form-group lg:col-span-3 !mb-0">
              <label className="form-label">Category</label>
              <select
                value={expenseForm.category}
                onChange={(e) =>
                  onChangeExpenseForm({ ...expenseForm, category: e.target.value })
                }
                required
              >
                {PHOTOGRAPHY_EXPENSE_CATEGORIES.map((cat) => (
                  <option key={cat.value} value={cat.value}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group lg:col-span-2 !mb-0">
              <label className="form-label">Amount ($)</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={expenseForm.amount}
                onChange={(e) =>
                  onChangeExpenseForm({ ...expenseForm, amount: e.target.value })
                }
                required
                placeholder="0.00"
              />
            </div>

            <div className="form-group lg:col-span-3 !mb-0">
              <label className="form-label">Date</label>
              <DatePicker
                className="input"
                value={expenseForm.date}
                onChange={(val) =>
                  onChangeExpenseForm({ ...expenseForm, date: val })
                }
                required
              />
            </div>

            <div className="form-group lg:col-span-4 !mb-0">
              <label className="form-label">Description</label>
              <input
                type="text"
                value={expenseForm.description}
                onChange={(e) =>
                  onChangeExpenseForm({
                    ...expenseForm,
                    description: e.target.value,
                  })
                }
                placeholder={
                  resolveExpenseCategoryMeta(expenseForm.category).examples ||
                  "Optional note or vendor"
                }
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/80">
            <span className="text-[11px] text-slate-500">
              Examples:{" "}
              {resolveExpenseCategoryMeta(expenseForm.category).examples}
            </span>
            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={onCloseExpenseForm}
                className="btn-cancel"
              >
                Cancel
              </button>
              <button type="submit" className="btn-save">
                Save Expense
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Search, Category & Period Filters (when expenses exist) */}
      {expenses.length > 0 && (
        <div className="flex flex-col lg:flex-row lg:items-center gap-2.5 mb-4 p-3 rounded-xl bg-slate-50/80 border border-slate-200/80">
          <div className="relative flex-1 min-w-0">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search description or category..."
              className="w-full pl-8 pr-8 py-2 rounded-lg border border-slate-200 bg-white text-xs text-slate-800 focus:border-teal-600 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X size={13} />
              </button>
            )}
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
            <div className="relative flex-1 sm:flex-initial">
              <Filter
                size={13}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
              />
              <select
                aria-label="Filter expenses by category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="w-full sm:w-auto pl-7 pr-7 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 focus:border-teal-600 focus:outline-none"
              >
                <option value="all">All Categories</option>
                {PHOTOGRAPHY_EXPENSE_CATEGORIES.map((cat) => (
                  <option key={cat.value} value={cat.value}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="relative flex-1 sm:flex-initial">
              <Calendar
                size={13}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
              />
              <select
                aria-label="Filter expenses by date period"
                value={periodFilter}
                onChange={(e) =>
                  setPeriodFilter(e.target.value as ExpensePeriodFilter)
                }
                className="w-full sm:w-auto pl-7 pr-7 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 focus:border-teal-600 focus:outline-none"
              >
                {EXPENSE_PERIOD_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="px-2.5 py-2 rounded-lg text-xs font-semibold text-teal-700 hover:bg-teal-50 transition-colors cursor-pointer shrink-0"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      )}

      {/* Body: Loading / Empty State / Table */}
      {loading ? (
        <div className="text-slate-500 text-sm py-6 text-center">
          Loading expenses...
        </div>
      ) : expenses.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 p-6 sm:p-10 text-center">
          <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 text-teal-700 flex items-center justify-center mx-auto mb-3.5 shadow-xs">
            <Receipt size={22} />
          </div>
          <h4 className="text-base font-bold text-slate-900 mb-1">
            No expenses logged yet
          </h4>
          <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto mb-5">
            Track shoot expenses and overhead to see your real studio net margin automatically. Pick a category below to log your first entry:
          </p>

          <div className="flex flex-wrap items-center justify-center gap-2 max-w-2xl mx-auto mb-6">
            {PHOTOGRAPHY_EXPENSE_CATEGORIES.slice(0, 5).map((cat) => (
              <button
                key={cat.value}
                type="button"
                onClick={() => onOpenExpenseForm(cat.value)}
                title={cat.examples}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-transform hover:scale-[1.02] cursor-pointer ${cat.badgeClass}`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${cat.dotClass}`} />
                {cat.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onOpenExpenseForm()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-teal-700 text-white text-xs font-bold transition-colors cursor-pointer"
          >
            <Plus size={15} /> Log Expense
          </button>
        </div>
      ) : filteredExpenses.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-8 text-center">
          <p className="text-sm font-semibold text-slate-700 mb-2">
            No expenses match your active filters.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="btn-outline px-3.5 py-1.5 text-xs"
          >
            Clear Filters
          </button>
        </div>
      ) : (
        <div
          className="table-wrapper"
          tabIndex={0}
          role="region"
          aria-label="Logged expenses"
        >
          <table className="w-full border-collapse text-left min-w-[680px]">
            <thead>
              <tr className="border-b-2 border-slate-200 text-slate-500 text-[11px] uppercase tracking-wider">
                <th className="py-3 px-2 font-bold">Date</th>
                <th className="py-3 px-2 font-bold">Category</th>
                <th className="py-3 px-2 font-bold">Description</th>
                <th className="py-3 px-2 font-bold">Amount</th>
                <th className="py-3 px-2 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredExpenses.map((exp) => {
                const catMeta = resolveExpenseCategoryMeta(exp.Category);
                const isConfirming = confirmDeleteId === `exp-${exp.Expense_ID}`;
                return (
                  <tr
                    key={exp.Expense_ID}
                    className="border-b border-slate-100 hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-3.5 px-2 text-sm text-slate-700 whitespace-nowrap">
                      {formatDate(exp.Expense_Date)}
                    </td>
                    <td className="py-3.5 px-2 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${catMeta.badgeClass}`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${catMeta.dotClass}`}
                        />
                        {catMeta.label}
                      </span>
                    </td>
                    <td className="py-3.5 px-2 text-sm text-slate-600 max-w-[300px] truncate">
                      {exp.Description || (
                        <span className="text-slate-400 italic">No description</span>
                      )}
                    </td>
                    <td className="py-3.5 px-2 text-sm font-bold text-red-700 tabular-nums whitespace-nowrap">
                      -{formatCurrency(Number(exp.Amount))}
                    </td>
                    <td className="py-3.5 px-2 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onDeleteExpense(exp.Expense_ID)}
                        aria-label="Delete expense"
                        className={`inline-flex items-center justify-center px-2.5 min-h-[32px] rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                          isConfirming
                            ? "bg-red-600 border-red-600 text-white"
                            : "bg-white border-red-200 text-red-600 hover:bg-red-50"
                        }`}
                      >
                        {isConfirming ? "Confirm?" : <Trash2 size={14} />}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            {hasActiveFilters && (
              <tfoot>
                <tr className="bg-slate-50/90 border-t border-slate-200">
                  <td
                    colSpan={3}
                    className="py-2.5 px-2 text-xs font-bold text-slate-600"
                  >
                    Filtered Subtotal ({filteredExpenses.length}{" "}
                    {filteredExpenses.length === 1 ? "expense" : "expenses"})
                  </td>
                  <td className="py-2.5 px-2 text-sm font-extrabold text-red-700 tabular-nums">
                    -{formatCurrency(filteredTotal)}
                  </td>
                  <td />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}
    </div>
  );
}
