export interface HubInquiry {
  Inquiry_ID: number;
  Contact_ID: number;
  Package_ID?: number | null;
  Contact_Name: string;
  Email: string;
  Phone?: string | null;
  Lead_Source?: string | null;
  Service_Type: string;
  Event_Date?: string | null;
  Pipeline_Stage: string;
  Estimated_Value?: number | null;
  Last_Contact_Date?: string | null;
  Last_Contact_By?: string | null;
  Message?: string | null;
  Proposal_Link?: string | null;
  Questionnaire_Data?: Record<string, any> | null;
  Portal_Pin?: string | null;
  Status_Flag?: string;
}

export interface ParsedFormField {
  label: string;
  value: string;
}

export interface ParsedInquiryMeta {
  isFormSubmission: boolean;
  formTitle?: string;
  venue?: string;
  eventDate?: string;
  duration?: string;
  leadSource?: string;
  budget?: string;
  guestCount?: string;
  fields: ParsedFormField[];
  oneLineSummary?: string;
}

const NAMED_ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&apos;": "'",
  "&nbsp;": " ",
  "&mdash;": "—",
  "&ndash;": "–",
  "&rsquo;": "’",
  "&lsquo;": "‘",
  "&rdquo;": "”",
  "&ldquo;": "“",
  "&bull;": "•",
  "&hellip;": "…",
};

/**
 * Decodes common named and numeric HTML entities safely (up to 2 passes for double-encoded payloads).
 */
export function decodeHtmlEntities(input: string): string {
  if (!input) return "";
  let text = input;
  for (let pass = 0; pass < 2; pass++) {
    const next = text
      .replace(/&(?:amp|lt|gt|quot|#39|apos|nbsp|mdash|ndash|rsquo|lsquo|rdquo|ldquo|bull|hellip);/gi, (m) => {
        return NAMED_ENTITIES[m.toLowerCase()] ?? m;
      })
      .replace(/&#(\d+);/g, (_, dec) => {
        const code = Number(dec);
        return Number.isFinite(code) ? String.fromCodePoint(code) : _;
      })
      .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
        const code = parseInt(hex, 16);
        return Number.isFinite(code) ? String.fromCodePoint(code) : _;
      });
    if (next === text) break;
    text = next;
  }
  return text;
}

/**
 * Strips HTML tags and decodes entities while preserving intentional line breaks.
 */
export function stripHtmlAndEntities(raw: string | null | undefined, singleLine = false): string {
  if (!raw) return "";
  let text = decodeHtmlEntities(String(raw));
  // Strip style/script blocks completely
  text = text
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ");
  // Turn block-level and break tags into newlines
  text = text
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(?:p|div|li|tr|h[1-6]|blockquote)>/gi, "\n")
    .replace(/<li[^>]*>/gi, "• ");
  // Remove remaining HTML tags
  text = text.replace(/<[^>]+>/g, "");
  // Decode entities again in case tags wrapped encoded text
  text = decodeHtmlEntities(text);

  if (singleLine) {
    return text.replace(/\s+/g, " ").trim();
  }

  return text
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function isFormSubmissionMessage(raw: string | null | undefined): boolean {
  if (!raw) return false;
  const cleaned = stripHtmlAndEntities(raw);
  return (
    /submitted form\s*:/i.test(cleaned) ||
    /form submission data\s*:/i.test(cleaned) ||
    /\bfield[_-]\d+/i.test(cleaned)
  );
}

/**
 * Turns dynamic keys like `field_174123_venue`, `FIELD_1234`, or `eventDate` into clean readable labels.
 */
export function humanizeFieldKey(rawKey: string, value?: string): string {
  const key = rawKey.trim().replace(/:$/, "");
  if (!key) return "Detail";

  // Dynamic form field IDs like field_174100239 or field_1
  if (/^field[_-]?\d+/i.test(key)) {
    const suffix = key.replace(/^field[_-]?\d+[_-]?/i, "").trim();
    if (suffix) {
      return suffix
        .replace(/[_-]+/g, " ")
        .replace(/([a-z])([A-Z])/g, "$1 $2")
        .replace(/\b\w/g, (c) => c.toUpperCase());
    }
    // Infer a friendly label from the field value when no suffix exists
    const val = (value || "").trim();
    if (/@.+\..+/.test(val)) return "Email";
    if (/^\+?[\d\s().-]{7,18}$/.test(val)) return "Phone";
    if (/^\d{4}-\d{2}-\d{2}$/.test(val) || /\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}/i.test(val)) {
      return "Event Date";
    }
    if (/\b\d+\s*(?:hr|hrs|hour|hours|min|mins|minutes)\b/i.test(val)) return "Coverage";
    if (/\$\s*\d/.test(val)) return "Budget";
    return "Details";
  }

  return key
    .replace(/[_-]+/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\s+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

function formatCompactDate(raw: string): string {
  const trimmed = raw.trim();
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (isoMatch) {
    const d = new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    }
  }
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime()) && trimmed.length >= 6 && /\d/.test(trimmed)) {
    return parsed.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  }
  return trimmed;
}

function formatCompactDuration(raw: string): string {
  return raw
    .trim()
    .replace(/\bhours?\b/i, (m) => (m.toLowerCase() === "hours" ? "hrs" : "hr"))
    .replace(/\bminutes?\b/i, "min");
}

/**
 * Extracts structured metadata & clean fields from form-submission messages and Questionnaire_Data.
 */
export function parseFormSubmission(
  rawMessage?: string | null,
  questionnaireData?: Record<string, any> | null,
  fallbackEventDate?: string | null,
  fallbackLeadSource?: string | null
): ParsedInquiryMeta {
  const cleaned = stripHtmlAndEntities(rawMessage || "");
  const isForm = isFormSubmissionMessage(rawMessage);
  const fieldsMap = new Map<string, string>();
  let formTitle: string | undefined;

  if (cleaned) {
    const titleMatch = cleaned.match(/submitted form\s*:\s*([^\n]+)/i);
    if (titleMatch?.[1]) {
      formTitle = titleMatch[1].trim();
    }

    // Parse "Label:\nValue" blocks and "Label: Value" single lines
    const lines = cleaned.split("\n").map((l) => l.trim());
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line) continue;
      if (/^(?:submitted form|form submission data)\s*:/i.test(line)) continue;

      const colonIdx = line.indexOf(":");
      if (colonIdx > 0 && colonIdx < 60) {
        const rawKey = line.slice(0, colonIdx).trim();
        let val = line.slice(colonIdx + 1).trim();

        // If value is on the next line (as produced by public-forms/submit)
        if (!val && i + 1 < lines.length && lines[i + 1] && !lines[i + 1].endsWith(":")) {
          val = lines[i + 1].trim();
          i++;
        }

        if (val && !rawKey.startsWith("_")) {
          const label = humanizeFieldKey(rawKey, val);
          if (!fieldsMap.has(label)) {
            fieldsMap.set(label, val);
          }
        }
      }
    }
  }

  // Merge Questionnaire_Data (skipping internal _ keys and Deliverable_Milestones)
  if (questionnaireData && typeof questionnaireData === "object") {
    const addEntry = (k: string, v: any) => {
      if (!k || k.startsWith("_") || k === "Deliverable_Milestones") return;
      if (v === null || v === undefined || v === "" || v === false) return;
      if (k === "customAnswers" && typeof v === "object") {
        Object.entries(v).forEach(([ck, cv]) => addEntry(ck, cv));
        return;
      }
      const valStr = Array.isArray(v)
        ? v.filter(Boolean).join(", ")
        : typeof v === "object"
        ? JSON.stringify(v)
        : stripHtmlAndEntities(String(v), true);
      if (!valStr) return;
      const label = humanizeFieldKey(k, valStr);
      if (!fieldsMap.has(label)) {
        fieldsMap.set(label, valStr);
      }
    };
    Object.entries(questionnaireData).forEach(([k, v]) => addEntry(k, v));
  }

  const fields: ParsedFormField[] = Array.from(fieldsMap.entries()).map(([label, value]) => ({
    label,
    value,
  }));

  const findByPattern = (re: RegExp): string | undefined => {
    const match = fields.find((f) => re.test(f.label));
    return match?.value;
  };

  const venue = findByPattern(/\b(venue|location|ceremony|reception|address|place|hotel|lodge|park|studio)\b/i);
  const rawDate =
    fallbackEventDate ||
    findByPattern(/\b(event\s*date|wedding\s*date|preferred\s*date|session\s*date|date)\b/i);
  const eventDate = rawDate ? formatCompactDate(rawDate) : undefined;
  const rawDuration = findByPattern(/\b(duration|coverage|hours?|length|time\s*needed|package\s*hours)\b/i);
  const duration = rawDuration ? formatCompactDuration(rawDuration) : undefined;
  const leadSource =
    fallbackLeadSource ||
    findByPattern(/\b(referral|hear\s*about|source|found\s*us)\b/i) ||
    (formTitle ? `Form: ${formTitle}` : undefined);
  const budget = findByPattern(/\b(budget|investment|price)\b/i);
  const guestCount = findByPattern(/\b(guest|people|attendees|party\s*size)\b/i);

  // Build concise scannable 1-line summary for thread list preview
  let oneLineSummary: string | undefined;
  if (isForm) {
    const parts: string[] = [];
    if (venue) parts.push(venue);
    if (eventDate) parts.push(eventDate);
    if (duration) parts.push(duration);

    // If none of venue/date/duration matched, pick first 2 non-contact meaningful fields
    if (parts.length === 0) {
      const interesting = fields
        .filter((f) => !/^(name|full\s*name|first\s*name|last\s*name|email|email\s*address|phone|phone\s*number)$/i.test(f.label))
        .slice(0, 2);
      interesting.forEach((f) => {
        const compact = f.value.length > 36 ? `${f.value.slice(0, 34)}…` : f.value;
        parts.push(compact);
      });
    }

    if (parts.length > 0) {
      oneLineSummary = `Inquiry: ${parts.join(" • ")}`;
    } else if (formTitle) {
      oneLineSummary = `Submitted ${formTitle}`;
    } else {
      oneLineSummary = "Submitted inquiry form";
    }
  }

  return {
    isFormSubmission: isForm,
    formTitle,
    venue,
    eventDate,
    duration,
    leadSource,
    budget,
    guestCount,
    fields,
    oneLineSummary,
  };
}

/**
 * Produces a clean, HTML-free, scannable preview line for the left thread list.
 */
export function getSanitizedSnippet(inq: HubInquiry): string {
  if (!inq.Message || !inq.Message.trim()) {
    return "No messages yet.";
  }

  const parsed = parseFormSubmission(
    inq.Message,
    inq.Questionnaire_Data,
    inq.Event_Date,
    inq.Lead_Source
  );
  if (parsed.isFormSubmission && parsed.oneLineSummary) {
    return parsed.oneLineSummary;
  }

  let text = stripHtmlAndEntities(inq.Message, true);
  // Clean up "[Email] ...", "[Email Sent]\nSubject: ..." prefixes for tidy snippets
  text = text
    .replace(/^\[Email(?:\s+Sent(?:\s+by\s+AI)?)?\]\s*/i, "")
    .replace(/^Subject:\s*/i, "")
    .replace(/\bStyle\s*Config\s*:[\s\S]*$/i, "")
    .trim();

  return text || "No messages yet.";
}

/**
 * Distinct soft color-coded service pill styles.
 */
export function getServiceBadgeStyle(serviceType?: string | null): {
  label: string;
  className: string;
} {
  const raw = (serviceType || "General Inquiry")
    .replace(/^Form Submission:\s*/i, "")
    .trim();
  const lower = raw.toLowerCase();

  if (/(wedding|elopement|bridal|ceremony)/.test(lower)) {
    return {
      label: raw,
      className: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
    };
  }
  if (/(birthday|party|celebration|anniversary|sweet\s*16|quince)/.test(lower)) {
    return {
      label: raw,
      className: "bg-amber-50 text-amber-800 border-amber-200/80",
    };
  }
  if (/(engagement|couple|proposal|love\s*story)/.test(lower)) {
    return {
      label: raw,
      className: "bg-violet-50 text-violet-700 border-violet-200/80",
    };
  }
  if (/(portrait|family|maternity|newborn|senior|headshot|branding)/.test(lower)) {
    return {
      label: raw,
      className: "bg-sky-50 text-sky-700 border-sky-200/80",
    };
  }
  return {
    label: raw,
    className: "bg-slate-100 text-slate-700 border-slate-200/80",
  };
}

export type ThreadStatusKind = "ai_draft" | "needs_reply" | "replied" | "empty";

export function isInboundSender(
  lastContactBy?: string | null,
  companyName?: string | null,
  message?: string | null
): boolean {
  if (message && /^\s*\[Email Sent(?:\s+by\s+AI)?\]/i.test(message)) {
    return false;
  }
  if (!lastContactBy) return false;
  const lower = lastContactBy.trim().toLowerCase();
  if (
    lower === "me" ||
    lower === "studio" ||
    lower === "admin" ||
    lower === "system" ||
    lower.includes("vendor") ||
    lower.includes("(ai)") ||
    lower.includes("you") ||
    lower.includes("note") ||
    lower.includes("automation")
  ) {
    return false;
  }
  if (companyName && lower === companyName.trim().toLowerCase()) {
    return false;
  }
  return true;
}

export function formatOutboundSenderLabel(
  rawSender?: string | null,
  companyName?: string | null
): string {
  const studioLabel = (companyName || "").trim() || "Me";
  const sender = (rawSender || "").trim();
  const lower = sender.toLowerCase();
  if (
    !sender ||
    lower === "me" ||
    lower === "studio" ||
    lower === "admin" ||
    lower === "vendor" ||
    lower === "vendor (email)" ||
    lower.startsWith("vendor (email")
  ) {
    return studioLabel;
  }
  if (lower.includes("(ai)")) {
    return sender;
  }
  if (lower.includes("vendor")) {
    return studioLabel;
  }
  return sender;
}

export function getThreadMeta(
  inq: HubInquiry,
  hasPendingDraft: boolean,
  lastReadAtMap: Record<number, number>,
  companyName?: string | null
): {
  hasMessages: boolean;
  isUnread: boolean;
  needsReply: boolean;
  isForm: boolean;
  status: ThreadStatusKind;
} {
  const hasMessages = Boolean(inq.Message && inq.Message.trim().length > 0);
  const isForm = isFormSubmissionMessage(inq.Message);
  const inbound = hasMessages && isInboundSender(inq.Last_Contact_By, companyName, inq.Message);

  const lastContactMs = inq.Last_Contact_Date ? new Date(inq.Last_Contact_Date).getTime() : 0;
  const lastReadMs = lastReadAtMap[inq.Inquiry_ID] || 0;
  const isUnread = inbound && lastContactMs > lastReadMs;

  let status: ThreadStatusKind = "empty";
  if (hasPendingDraft) status = "ai_draft";
  else if (inbound) status = "needs_reply";
  else if (hasMessages) status = "replied";

  return {
    hasMessages,
    isUnread,
    needsReply: inbound,
    isForm,
    status,
  };
}

export function formatRelativeTime(dateStr?: string | null): string {
  if (!dateStr) return "";
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return "";
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return "Yesterday";
  if (diffDay < 7) return `${diffDay}d`;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
