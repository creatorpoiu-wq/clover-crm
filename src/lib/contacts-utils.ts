export interface DirectoryContact {
  Contact_ID: number;
  Name: string;
  Email: string;
  Phone: string;
  Lead_Source: string;
  Package_ID?: number | null;
  Package_Name?: string | null;
  Company?: string;
  Address?: string;
  Status?: string;
}

export interface FormattedPhone {
  raw: string;
  display: string;
  digits: string;
  telHref: string;
  whatsappHref: string | null;
}

/**
 * Cleanly formats raw phone values for readable display while preserving raw digits
 * for copying, dialing (tel:), and WhatsApp outreach.
 */
export function formatPhoneDisplay(raw?: string | null): FormattedPhone | null {
  if (!raw || !raw.trim()) return null;
  const trimmed = raw.trim();
  const hasPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/\D/g, "");

  if (!digits) return null;

  let display = trimmed;
  if (digits.length === 10) {
    display = `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  } else if (digits.length === 11 && digits.startsWith("1")) {
    display = `+1 (${digits.slice(1, 4)}) ${digits.slice(4, 7)}-${digits.slice(7)}`;
  } else if (hasPlus && digits.length >= 11 && digits.length <= 15) {
    const ccLen = digits.length - 10;
    const cc = digits.slice(0, ccLen);
    const rest = digits.slice(ccLen);
    display = `+${cc} ${rest.slice(0, 3)} ${rest.slice(3, 6)} ${rest.slice(6)}`;
  }

  return {
    raw: trimmed,
    display,
    digits,
    telHref: `tel:${hasPlus ? `+${digits}` : digits}`,
    whatsappHref: digits.length >= 7 ? `https://wa.me/${digits}` : null,
  };
}

export type SourceIconKey =
  | "form"
  | "funnel"
  | "ai"
  | "social"
  | "referral"
  | "globe"
  | "tag";

export interface SourcePresentation {
  category: string;
  label: string;
  iconKey: SourceIconKey;
  badgeClass: string;
}

/**
 * Classifies and styles lead/client attribution sources for easy scanning and filtering.
 */
export function classifyLeadSource(raw?: string | null): SourcePresentation {
  const label = (raw || "").trim() || "Other";
  const lower = label.toLowerCase();

  if (lower.includes("embedded form") || lower.startsWith("form:")) {
    return {
      category: "Embedded Form",
      label,
      iconKey: "form",
      badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200/80",
    };
  }
  if (lower.includes("booking funnel") || lower.includes("portrait funnel") || lower.includes("funnel")) {
    return {
      category: "Booking Funnel",
      label,
      iconKey: "funnel",
      badgeClass: "bg-teal-50 text-teal-700 border-teal-200/80",
    };
  }
  if (lower.includes("chatgpt") || lower.includes("ai") || lower.includes("openai")) {
    return {
      category: "ChatGPT",
      label,
      iconKey: "ai",
      badgeClass: "bg-violet-50 text-violet-700 border-violet-200/80",
    };
  }
  if (
    lower.includes("instagram") ||
    lower.includes("tiktok") ||
    lower.includes("facebook") ||
    lower.includes("social")
  ) {
    return {
      category: "Social",
      label,
      iconKey: "social",
      badgeClass: "bg-pink-50 text-pink-700 border-pink-200/80",
    };
  }
  if (lower.includes("referral") || lower.includes("friend") || lower.includes("word of mouth")) {
    return {
      category: "Referral",
      label,
      iconKey: "referral",
      badgeClass: "bg-amber-50 text-amber-800 border-amber-200/80",
    };
  }
  if (lower.includes("website") || lower.includes("google") || lower.includes("scheduler")) {
    return {
      category: "Website",
      label,
      iconKey: "globe",
      badgeClass: "bg-sky-50 text-sky-700 border-sky-200/80",
    };
  }

  return {
    category: "Other",
    label,
    iconKey: "tag",
    badgeClass: "bg-slate-100 text-slate-600 border-slate-200/80",
  };
}

export function getPackageBadgeClasses(pkgName?: string | null): string {
  const lower = (pkgName || "").toLowerCase();
  if (lower.includes("signature")) {
    return "bg-emerald-50 text-emerald-800 border-emerald-200/90";
  }
  if (lower.includes("reserve") || lower.includes("luxury") || lower.includes("premier")) {
    return "bg-indigo-50 text-indigo-800 border-indigo-200/90";
  }
  return "bg-sky-50 text-sky-800 border-sky-200/90";
}
