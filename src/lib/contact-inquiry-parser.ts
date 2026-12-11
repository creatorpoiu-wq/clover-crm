import {
  parseFormSubmission,
  stripHtmlAndEntities,
  humanizeFieldKey,
  isFormSubmissionMessage,
} from "@/lib/hub-utils";

export interface ParsedContactSubmission {
  isFormSubmission: boolean;
  formName?: string;
  service?: string;
  eventDate?: string;
  venue?: string;
  coverage?: string;
  leadSource?: string;
  notes?: string;
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
  extraFields: Array<{ label: string; value: string }>;
  hiddenEmptyFields: string[];
  rawText: string;
}

export interface ProjectMetaSummary {
  eventDate?: string;
  venue?: string;
  coverage?: string;
  leadSource?: string;
}

/**
 * Known form-field labels that may appear inline on a single flattened line
 * (e.g., "Submitted form: Contact Form Full Name: Jodi ... Style Config:").
 */
const INLINE_LABEL_PATTERNS = [
  "Submitted form",
  "Form Submission Data",
  "Full Name",
  "First Name",
  "Last Name",
  "Client Name",
  "Your Name",
  "Name",
  "Email Address",
  "E-mail Address",
  "Your Email",
  "Email",
  "Phone Number",
  "Mobile Number",
  "Telephone",
  "Phone",
  "Select Your Service",
  "Service Type",
  "Service",
  "Session Type",
  "Event Type",
  "Package",
  "Wedding Date",
  "Event Date",
  "Preferred Date",
  "Session Date",
  "Date",
  "Location\\s*\\/\\s*Venue",
  "Venue\\s*\\/\\s*Location",
  "Wedding Venue",
  "Event Location",
  "Location",
  "Venue",
  "How did you hear about us\\s*\\??",
  "Lead Source",
  "Referral Source",
  "Referral",
  "Length of session\\/Wedding coverage you are looking for\\s*\\??",
  "Length of session",
  "Wedding coverage",
  "Coverage Length",
  "Coverage Duration",
  "Coverage",
  "Duration",
  "Hours",
  "Guest Count",
  "Estimated Budget",
  "Budget",
  "Additional Details",
  "Additional Notes",
  "Notes",
  "Message",
  "Tell us more",
  "Style Config",
];

const INLINE_SPLIT_REGEX = new RegExp(
  `(?<!^)(?=(?:${INLINE_LABEL_PATTERNS.join("|")})\\s*:)`,
  "gi"
);

function formatReadableDate(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  const trimmed = String(raw).trim();
  if (!trimmed) return undefined;

  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (isoMatch) {
    const d = new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    }
  }

  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime()) && trimmed.length >= 6 && /\d/.test(trimmed)) {
    return parsed.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }
  return trimmed;
}

function isEmptyOrNoiseValue(val: string): boolean {
  const trimmed = val.trim();
  if (!trimmed) return true;
  if (trimmed === "{}" || trimmed === "[]" || trimmed === "null" || trimmed === "undefined") {
    return true;
  }
  return false;
}

function normalizeInlineFormText(cleaned: string): string {
  // Insert line breaks before recognized labels when a submission was flattened onto 1-2 lines
  return cleaned
    .replace(INLINE_SPLIT_REGEX, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Parses a communication message (HTML, multi-line, or inline flattened form submission)
 * into a structured Lead Inquiry Brief suitable for the Contact Detail page.
 */
export function parseContactFormSubmission(
  rawMessage?: string | null,
  questionnaireData?: Record<string, any> | null,
  fallbackEventDate?: string | null,
  fallbackLeadSource?: string | null
): ParsedContactSubmission {
  const cleanedRaw = stripHtmlAndEntities(rawMessage || "");
  const isForm = isFormSubmissionMessage(rawMessage);

  if (!isForm) {
    return {
      isFormSubmission: false,
      extraFields: [],
      hiddenEmptyFields: [],
      rawText: cleanedRaw,
    };
  }

  const normalizedText = normalizeInlineFormText(cleanedRaw);
  const lines = normalizedText
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  let formName: string | undefined;
  const entries = new Map<string, string>();
  const hiddenEmptyFields: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    const formHeaderMatch = line.match(/^(?:submitted form|form submission data)\s*:\s*(.*)$/i);
    if (formHeaderMatch) {
      const candidate = formHeaderMatch[1].trim();
      if (candidate) formName = candidate;
      continue;
    }

    const colonIdx = line.indexOf(":");
    if (colonIdx > 0 && colonIdx < 90) {
      const rawKey = line.slice(0, colonIdx).trim();
      let val = line.slice(colonIdx + 1).trim();

      // Check if value is on the following line (multi-line label:\nvalue format)
      if (!val && i + 1 < lines.length) {
        const nextLine = lines[i + 1];
        const nextColonIdx = nextLine.indexOf(":");
        const looksLikeNextKey =
          nextLine.endsWith(":") ||
          (nextColonIdx > 0 && nextColonIdx < 50 && /^(?:full\s*name|email|phone|select|date|location|venue|how\s+did|length|additional|notes|style\s*config|field[_-]\d+)/i.test(nextLine));
        if (!looksLikeNextKey) {
          val = nextLine;
          i++;
        }
      }

      const cleanKey = rawKey.replace(/\?+$/, "").trim();
      const lowerKey = cleanKey.toLowerCase();

      // Hide Style Config or any internal/empty trailing key from primary brief
      if (lowerKey === "style config" || lowerKey.startsWith("_") || isEmptyOrNoiseValue(val)) {
        if (cleanKey && !hiddenEmptyFields.includes(cleanKey)) {
          hiddenEmptyFields.push(cleanKey);
        }
        continue;
      }

      const label = humanizeFieldKey(cleanKey, val);
      if (!entries.has(label)) {
        entries.set(label, val);
      }
    }
  }

  // Also merge base parseFormSubmission / Questionnaire_Data as fallback
  const baseParsed = parseFormSubmission(
    normalizedText,
    questionnaireData,
    fallbackEventDate,
    fallbackLeadSource
  );
  if (!formName && baseParsed.formTitle) {
    formName = baseParsed.formTitle;
  }
  for (const f of baseParsed.fields) {
    const lower = f.label.toLowerCase();
    if (lower === "style config" || isEmptyOrNoiseValue(f.value)) continue;
    if (!entries.has(f.label)) {
      entries.set(f.label, f.value);
    }
  }

  const allFields = Array.from(entries.entries()).map(([label, value]) => ({
    label,
    value,
  }));

  const consumedLabels = new Set<string>();
  const pickField = (re: RegExp): string | undefined => {
    const match = allFields.find((f) => !consumedLabels.has(f.label) && re.test(f.label));
    if (match) {
      consumedLabels.add(match.label);
      return match.value;
    }
    return undefined;
  };

  const contactName = pickField(/^(?:full\s*name|your\s*name|client\s*name|name)$/i);
  const contactEmail = pickField(/^(?:email\s*address|e-?mail|your\s*email)$/i);
  const contactPhone = pickField(/^(?:phone\s*number|phone|mobile|telephone)$/i);
  const service = pickField(/\b(?:select\s*your\s*service|service\s*type|service|session\s*type|event\s*type|package)\b/i);
  const rawDate =
    pickField(/\b(?:event\s*date|wedding\s*date|preferred\s*date|session\s*date|date)\b/i) ||
    fallbackEventDate ||
    undefined;
  const venue = pickField(/\b(?:location|venue|ceremony|reception|place|hotel|lodge|studio)\b/i);
  const coverage = pickField(/\b(?:length\s*of\s*session|coverage|duration|hours?|time\s*needed)\b/i);
  const leadSource =
    pickField(/\b(?:how\s*did\s*you\s*hear|referral|lead\s*source|found\s*us|source)\b/i) ||
    fallbackLeadSource ||
    undefined;
  const notes = pickField(/\b(?:additional\s*details?|additional\s*notes?|notes?|message|tell\s*us|vision|comments?)\b/i);

  const extraFields = allFields.filter(
    (f) =>
      !consumedLabels.has(f.label) &&
      !/^style\s*config$/i.test(f.label) &&
      !isEmptyOrNoiseValue(f.value)
  );

  return {
    isFormSubmission: true,
    formName,
    service,
    eventDate: formatReadableDate(rawDate),
    venue,
    coverage,
    leadSource,
    notes,
    contactName,
    contactEmail,
    contactPhone,
    extraFields,
    hiddenEmptyFields,
    rawText: normalizedText || cleanedRaw,
  };
}

/**
 * Resolves at-a-glance booking metadata (eventDate, venue, coverage, leadSource)
 * for a Project/Inquiry row by combining Inquiry columns, Questionnaire_Data,
 * and any associated form-submission communications.
 */
export function extractProjectMetadata(
  inquiry: {
    Inquiry_ID: number;
    Event_Date?: string | null;
    Questionnaire_Data?: Record<string, any> | null;
  },
  communications: Array<{ Inquiry_ID?: number | null; Message?: string | null }>,
  contactLeadSource?: string | null
): ProjectMetaSummary {
  const linkedComms = communications.filter(
    (c) => c.Inquiry_ID != null && Number(c.Inquiry_ID) === Number(inquiry.Inquiry_ID)
  );
  const candidateComms = linkedComms.length > 0 ? linkedComms : communications;
  const formComm = candidateComms.find((c) => isFormSubmissionMessage(c.Message));

  if (formComm) {
    const parsed = parseContactFormSubmission(
      formComm.Message,
      inquiry.Questionnaire_Data,
      inquiry.Event_Date,
      contactLeadSource
    );
    return {
      eventDate: formatReadableDate(inquiry.Event_Date) || parsed.eventDate,
      venue: parsed.venue,
      coverage: parsed.coverage,
      leadSource: parsed.leadSource || contactLeadSource || undefined,
    };
  }

  const parsed = parseFormSubmission(
    "",
    inquiry.Questionnaire_Data,
    inquiry.Event_Date,
    contactLeadSource
  );

  return {
    eventDate: formatReadableDate(inquiry.Event_Date) || parsed.eventDate,
    venue: parsed.venue,
    coverage: parsed.duration,
    leadSource: parsed.leadSource || contactLeadSource || undefined,
  };
}
