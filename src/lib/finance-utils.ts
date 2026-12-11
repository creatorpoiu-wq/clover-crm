export interface FinanceInvoice {
  Invoice_ID: number;
  Inquiry_ID: number;
  Contact_Name: string;
  Service_Type: string;
  Issue_Date: string;
  Due_Date: string;
  Status: string;
  Total_Amount: number;
}

export interface FinanceExpense {
  Expense_ID: number;
  Category: string;
  Amount: number;
  Expense_Date: string;
  Description: string;
}

export interface ExpenseCategoryMeta {
  value: string;
  label: string;
  examples: string;
  badgeClass: string;
  dotClass: string;
}

export const PHOTOGRAPHY_EXPENSE_CATEGORIES: ExpenseCategoryMeta[] = [
  {
    value: "Gear & Equipment",
    label: "Gear & Equipment",
    examples: "Camera bodies, lenses, lighting, memory cards",
    badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200/80",
    dotClass: "bg-indigo-500",
  },
  {
    value: "Travel & Lodging",
    label: "Travel & Lodging",
    examples: "Flights, mileage, resort stays, parking",
    badgeClass: "bg-sky-50 text-sky-700 border-sky-200/80",
    dotClass: "bg-sky-500",
  },
  {
    value: "Crew & Second Shooters",
    label: "Crew & Second Shooters",
    examples: "Second shooters, assistants, video editors",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200/80",
    dotClass: "bg-amber-500",
  },
  {
    value: "Client Delivery & Print Store",
    label: "Client Delivery & Print Store",
    examples: "Lab prints, heirloom albums, packaging, shipping",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
    dotClass: "bg-emerald-500",
  },
  {
    value: "Software & Marketing",
    label: "Software & Marketing",
    examples: "Lightroom, gallery hosting, CRM, paid ads",
    badgeClass: "bg-violet-50 text-violet-700 border-violet-200/80",
    dotClass: "bg-violet-500",
  },
  {
    value: "Studio & Insurance",
    label: "Studio & Insurance",
    examples: "Studio rent, gear insurance, liability coverage",
    badgeClass: "bg-teal-50 text-teal-700 border-teal-200/80",
    dotClass: "bg-teal-500",
  },
  {
    value: "Other",
    label: "Other",
    examples: "Misc business expenses & supplies",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200/80",
    dotClass: "bg-slate-400",
  },
];

const LEGACY_CATEGORY_MAP: Record<string, string> = {
  software: "Software & Marketing",
  "software & subscriptions": "Software & Marketing",
  equipment: "Gear & Equipment",
  gear: "Gear & Equipment",
  travel: "Travel & Lodging",
  contractors: "Crew & Second Shooters",
  "second shooter": "Crew & Second Shooters",
  prints: "Client Delivery & Print Store",
  "print store": "Client Delivery & Print Store",
};

/**
 * Resolves any stored expense category (including legacy values like "Software" or "Equipment")
 * to its photography-tailored metadata & badge styling.
 */
export function resolveExpenseCategoryMeta(rawCategory?: string | null): ExpenseCategoryMeta {
  const cleaned = (rawCategory || "").trim();
  if (!cleaned) {
    return PHOTOGRAPHY_EXPENSE_CATEGORIES[PHOTOGRAPHY_EXPENSE_CATEGORIES.length - 1];
  }

  const direct = PHOTOGRAPHY_EXPENSE_CATEGORIES.find(
    (c) => c.value.toLowerCase() === cleaned.toLowerCase()
  );
  if (direct) return direct;

  const mappedValue = LEGACY_CATEGORY_MAP[cleaned.toLowerCase()];
  if (mappedValue) {
    const mapped = PHOTOGRAPHY_EXPENSE_CATEGORIES.find((c) => c.value === mappedValue);
    if (mapped) return mapped;
  }

  return {
    value: cleaned,
    label: cleaned,
    examples: "",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200/80",
    dotClass: "bg-slate-400",
  };
}

export type ExpensePeriodFilter =
  | "all"
  | "this_month"
  | "last_30"
  | "this_quarter"
  | "this_year";

export const EXPENSE_PERIOD_OPTIONS: { value: ExpensePeriodFilter; label: string }[] = [
  { value: "all", label: "All Time" },
  { value: "this_month", label: "This Month" },
  { value: "last_30", label: "Last 30 Days" },
  { value: "this_quarter", label: "This Quarter" },
  { value: "this_year", label: "This Year" },
];

export function matchesExpensePeriod(
  dateStr: string | null | undefined,
  period: ExpensePeriodFilter
): boolean {
  if (period === "all") return true;
  if (!dateStr) return false;

  const parts = String(dateStr).split("T")[0].split("-").map(Number);
  if (parts.length !== 3 || !parts.every(Number.isFinite)) return false;

  const expDate = new Date(parts[0], parts[1] - 1, parts[2]);
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  if (period === "this_month") {
    return (
      expDate.getFullYear() === now.getFullYear() &&
      expDate.getMonth() === now.getMonth()
    );
  }
  if (period === "last_30") {
    const thirtyAgo = new Date(todayStart);
    thirtyAgo.setDate(thirtyAgo.getDate() - 30);
    return expDate >= thirtyAgo;
  }
  if (period === "this_quarter") {
    const currentQuarter = Math.floor(now.getMonth() / 3);
    const expQuarter = Math.floor(expDate.getMonth() / 3);
    return (
      expDate.getFullYear() === now.getFullYear() &&
      expQuarter === currentQuarter
    );
  }
  if (period === "this_year") {
    return expDate.getFullYear() === now.getFullYear();
  }
  return true;
}

export function formatCurrency(val: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(Number.isFinite(val) ? val : 0);
}

const PAID_STATUSES = new Set(["Paid", "Partially Paid", "Deposit Paid"]);

export interface FinanceSummaryMetrics {
  collectedRevenue: number;
  paidInvoiceCount: number;
  pendingBalance: number;
  pendingInvoiceCount: number;
  overdueBalance: number;
  overdueCount: number;
  totalExpenses: number;
  expenseCount: number;
  topExpenseCategory: string | null;
  netMargin: number;
  marginPercent: number | null;
}

export function computeFinanceSummary(
  invoices: FinanceInvoice[],
  expenses: FinanceExpense[]
): FinanceSummaryMetrics {
  let collectedRevenue = 0;
  let paidInvoiceCount = 0;
  let pendingBalance = 0;
  let pendingInvoiceCount = 0;
  let overdueBalance = 0;
  let overdueCount = 0;

  invoices.forEach((inv) => {
    const amt = Number(inv.Total_Amount) || 0;
    if (PAID_STATUSES.has(inv.Status)) {
      collectedRevenue += amt;
      paidInvoiceCount += 1;
    } else {
      pendingBalance += amt;
      pendingInvoiceCount += 1;
      if (inv.Status === "Overdue") {
        overdueBalance += amt;
        overdueCount += 1;
      }
    }
  });

  let totalExpenses = 0;
  const byCategory = new Map<string, number>();
  expenses.forEach((exp) => {
    const amt = Number(exp.Amount) || 0;
    totalExpenses += amt;
    const cat = resolveExpenseCategoryMeta(exp.Category).label;
    byCategory.set(cat, (byCategory.get(cat) || 0) + amt);
  });

  let topExpenseCategory: string | null = null;
  let topAmount = 0;
  byCategory.forEach((amount, cat) => {
    if (amount > topAmount) {
      topAmount = amount;
      topExpenseCategory = cat;
    }
  });

  const netMargin = collectedRevenue - totalExpenses;
  const marginPercent =
    collectedRevenue > 0 ? Math.round((netMargin / collectedRevenue) * 100) : null;

  return {
    collectedRevenue,
    paidInvoiceCount,
    pendingBalance,
    pendingInvoiceCount,
    overdueBalance,
    overdueCount,
    totalExpenses,
    expenseCount: expenses.length,
    topExpenseCategory,
    netMargin,
    marginPercent,
  };
}
