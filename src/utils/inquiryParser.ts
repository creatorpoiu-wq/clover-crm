import { decodeHtmlEntities, humanizeFieldKey, stripHtmlAndEntities } from "@/lib/hub-utils";

export interface ParsedInquiryField {
  key: string;
  label: string;
  value: string;
}

export interface ParsedInquiryMessage {
  isInquiry: boolean;
  sourceBadge: string;
  formTitle?: string;
  service?: string;
  clientName?: string;
  email?: string;
  phone?: string;
  eventDateFormatted?: string;
  eventDateRaw?: string;
  venue?: string;
  coverageDuration?: string;
  referralSource?: string;
  budget?: string;
  guestCount?: string;
  additionalDetails?: string;
  extraFields: ParsedInquiryField[];
  allFields: ParsedInquiryField[];
  rawText: string;
}

export interface ParsedEmailMessage {
  isEmail: boolean;
  isAutoReply: boolean;
  isAiSent: boolean;
  channelLabel: "Email" | "Auto-Reply" | "AI Email";
  subject?: string;
  greeting?: string;
  paragraphs: string[];
  fullBody: string;
  previewBody: string;
  isCollapsible: boolean;
}

export interface ParseInquiryOptions {
  type?: string;
  questionnaireData?: Record<string, unknown> | null;
  fallbackService?: string | null;
  fallbackEventDate?: string | null;
  fallbackLeadSource?: string | null;
}

export interface FormSchemaFieldLike {
  id?: string;
  type?: string;
  label?: string;
}

const INTERNAL_KEY_PATTERNS: RegExp[] = [
  /^_/,
  /\bstyle\s*config\b/i,
  /\blayout\s*config\b/i,
  /\btheme\s*config\b/i,
  /\bform\s*config\b/i,
  /\bwidget\s*config\b/i,
  /\bcustom\s*css\b/i,
  /\bdeliverable[_\s]*milestones\b/i,
  /\bportal[_\s]*pin\b/i,
  /\bhoneypot\b/i,
  /^_?hp$/i,
  /^csrf/i,
  /^recaptcha/i,
  /^turnstile/i,
];

/**
 * Known inquiry field labels ordered longest-first so inline wall-of-text submissions
 * split cleanly without false-splitting inside shorter substrings.
 */
const KNOWN_INLINE_LABELS: string[] = [
  "Length of session/Wedding coverage you are looking for ?",
  "Length of session/Wedding coverage you are looking for?",
  "Length of session / Wedding coverage you are looking for?",
  "Length of session/Wedding coverage you are looking for",
  "Length of session / Wedding coverage",
  "Length of Session",
  "Wedding Coverage",
  "Coverage Duration",
  "Coverage Length",
  "How did you hear about us?",
  "How did you hear about us",
  "How Did You Hear About Us?",
  "How Did You Hear About Us",
  "Select Your Service",
  "Additional Details",
  "Additional Information",
  "Additional Notes",
  "Tell us about your event",
  "Tell us more",
  "Location / Venue",
  "Location/Venue",
  "Ceremony Venue",
  "Reception Venue",
  "Event Location",
  "Email Address",
  "Phone Number",
  "Mobile Number",
  "Session Date",
  "Wedding Date",
  "Preferred Date",
  "Event Date",
  "Guest Count",
  "Number of Guests",
  "Estimated Budget",
  "Full Name",
  "First Name",
  "Last Name",
  "Client Name",
  "Your Name",
  "Lead Source",
  "Referral Source",
  "Service Type",
  "Package",
  "Service",
  "Location",
  "Venue",
  "Duration",
  "Coverage",
  "Budget",
  "Notes",
  "Message",
  "Email",
  "Phone",
  "Name",
  "Date",
  "Style Config",
  "Layout Config",
  "Form Config",
];

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function isInternalArtifactKey(key: string): boolean {
  const normalized = key.trim().replace(/[:?]+$/, "").trim();
  if (!normalized) return true;
  return INTERNAL_KEY_PATTERNS.some((re) => re.test(normalized));
}

function isInternalConfigBlob(val: string): boolean {
  const trimmed = val.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
    if (
      /"(?:bgColor|backgroundColor|buttonColor|fontFamily|scheduleLink|autoReplySubject|borderRadius|primaryColor|textColor)"/i.test(
        trimmed
      )
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Collapses accidental exact repetition within a single field value
 * (e.g. "Hibiscus Lodge\nHibiscus Lodge" or "Hibiscus Lodge • Hibiscus Lodge").
 */
export function deduplicateValueText(raw: string): string {
  const cleaned = stripHtmlAndEntities(raw)
    .replace(/\s*\bStyle\s*Config\s*:[\s\S]*$/i, "")
    .trim();
  if (!cleaned) return "";

  // Deduplicate identical lines
  const lines = cleaned
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  const uniqueLines: string[] = [];
  const seenLines = new Set<string>();
  for (const line of lines) {
    const norm = line.toLowerCase().replace(/\s+/g, " ");
    if (!seenLines.has(norm)) {
      seenLines.add(norm);
      uniqueLines.push(line);
    }
  }

  let result = uniqueLines.join("\n").trim();

  // Deduplicate exact repeated half when concatenated on one line ("Foo Bar Foo Bar")
  if (result.length >= 8 && !result.includes("\n")) {
    const repeatedMatch = /^(.{4,}?)(?:\s*[•|,/-]?\s+\1)+$/i.exec(result);
    if (repeatedMatch?.[1]) {
      result = repeatedMatch[1].trim();
    }
  }

  return result;
}

export function formatEditorialDate(raw?: string | null): {
  formatted?: string;
  raw?: string;
} {
  if (!raw) return {};
  const trimmed = String(raw).trim();
  if (!trimmed) return {};

  const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(trimmed);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]) - 1;
    const day = Number(isoMatch[3]);
    const d = new Date(year, month, day);
    if (!Number.isNaN(d.getTime())) {
      return {
        formatted: d.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        }),
        raw: trimmed.slice(0, 10),
      };
    }
  }

  // Handle DD/MM/YYYY or MM/DD/YYYY gracefully via Date when parseable
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime()) && /\d{4}/.test(trimmed)) {
    return {
      formatted: parsed.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      }),
      raw: trimmed,
    };
  }

  return { formatted: trimmed, raw: trimmed };
}

function normalizeLabelForDisplay(rawLabel: string, value?: string): string {
  const trimmed = rawLabel
    .trim()
    .replace(/\s*\?\s*:?\s*$/, "")
    .replace(/:+$/, "")
    .replace(/\s+/g, " ")
    .trim();

  if (/^field[_-]?\d+/i.test(trimmed)) {
    return humanizeFieldKey(trimmed, value);
  }

  if (/length of session|wedding coverage|coverage duration|coverage length/i.test(trimmed)) {
    return "Coverage Duration";
  }
  if (/how did you hear about us|referral|found us/i.test(trimmed)) {
    return "How Did You Hear About Us?";
  }
  if (/location\s*\/?\s*venue|^venue$|^location$/i.test(trimmed)) {
    return "Location / Venue";
  }
  if (/additional details|additional notes|additional information|tell us about/i.test(trimmed)) {
    return "Additional Details";
  }
  if (/select your service|^service type$|^service$/i.test(trimmed)) {
    return "Service";
  }
  if (/^(?:event|wedding|session|preferred)?\s*date$/i.test(trimmed)) {
    return "Event Date";
  }
  if (/^full\s*name$|^your\s*name$|^client\s*name$|^name$/i.test(trimmed)) {
    return "Full Name";
  }
  if (/^email(?:\s*address)?$/i.test(trimmed)) {
    return "Email";
  }
  if (/^phone(?:\s*number)?$|^mobile(?:\s*number)?$/i.test(trimmed)) {
    return "Phone";
  }

  return trimmed;
}

function canonicalKeyForDedup(displayLabel: string): string {
  return displayLabel.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
}

/**
 * Sanitizes and deduplicates raw form submission payloads prior to storage (ingestion)
 * or when parsing structured JSON payloads. Strips internal `_` keys, Style Config, and duplicates.
 */
export function sanitizeFormSubmissionRecord(
  formData: Record<string, unknown>,
  schemaFields?: FormSchemaFieldLike[] | null
): {
  sanitizedMap: Record<string, string>;
  entries: ParsedInquiryField[];
} {
  const schemaById = new Map<string, FormSchemaFieldLike>();
  if (Array.isArray(schemaFields)) {
    for (const f of schemaFields) {
      if (f?.id) schemaById.set(String(f.id), f);
    }
  }

  const dedupMap = new Map<string, ParsedInquiryField>();

  const ingest = (rawKey: string, rawVal: unknown) => {
    if (!rawKey) return;
    const schemaDef = schemaById.get(rawKey);
    if (schemaDef?.type && schemaDef.type.startsWith("_")) return;

    const resolvedRawLabel = schemaDef?.label || rawKey;
    if (isInternalArtifactKey(rawKey) || isInternalArtifactKey(resolvedRawLabel)) {
      return;
    }

    if (rawVal === null || rawVal === undefined || rawVal === false) return;

    if (rawKey === "customAnswers" && typeof rawVal === "object" && !Array.isArray(rawVal)) {
      for (const [ck, cv] of Object.entries(rawVal as Record<string, unknown>)) {
        ingest(ck, cv);
      }
      return;
    }

    const strVal = Array.isArray(rawVal)
      ? rawVal.map((v) => String(v ?? "").trim()).filter(Boolean).join(", ")
      : typeof rawVal === "object"
        ? JSON.stringify(rawVal)
        : String(rawVal);

    if (!strVal.trim() || isInternalConfigBlob(strVal)) return;

    const cleanVal = deduplicateValueText(strVal);
    if (!cleanVal || isInternalConfigBlob(cleanVal)) return;

    const displayLabel = normalizeLabelForDisplay(resolvedRawLabel, cleanVal);
    const canon = canonicalKeyForDedup(displayLabel);
    if (!canon || isInternalArtifactKey(displayLabel)) return;

    const existing = dedupMap.get(canon);
    if (!existing) {
      dedupMap.set(canon, { key: canon, label: displayLabel, value: cleanVal });
    } else if (existing.value.length < cleanVal.length && !cleanVal.toLowerCase().includes(existing.value.toLowerCase())) {
      // Keep existing if identical/superset; avoid duplicating repeated values
      return;
    }
  };

  for (const [k, v] of Object.entries(formData || {})) {
    ingest(k, v);
  }

  const entries = Array.from(dedupMap.values());
  const sanitizedMap: Record<string, string> = {};
  for (const entry of entries) {
    sanitizedMap[entry.label] = entry.value;
  }

  return { sanitizedMap, entries };
}

/**
 * Extracts key-value pairs from both multi-line ("Label:\nValue" / "Label: Value")
 * and concatenated inline wall-of-text inquiry strings, automatically deduplicating
 * repeated labels and stripping Style Config / internal artifacts.
 */
function extractFieldsFromRawText(cleanedText: string): {
  formTitle?: string;
  entries: ParsedInquiryField[];
} {
  let working = cleanedText.replace(/\r\n/g, "\n").trim();
  let formTitle: string | undefined;

  const titleMatch = working.match(/^(?:submitted form|form submission data)\s*:\s*([^\n]+)/i);
  if (titleMatch?.[1]) {
    const candidate = titleMatch[1].trim();
    // Guard against inline concatenation right after the form title ("Contact Form Full Name: Jodi...")
    const inlineStart = candidate.search(
      /\b(?:Full Name|Name|Email Address|Email|Phone|Select Your Service|Service|Date|Event Date|Location\s*\/?\s*Venue)\s*:/i
    );
    if (inlineStart > 0) {
      formTitle = candidate.slice(0, inlineStart).trim();
      working = candidate.slice(inlineStart) + "\n" + working.slice(titleMatch[0].length);
    } else {
      formTitle = candidate;
      working = working.slice(titleMatch[0].length).trim();
    }
  }

  // Strip any trailing or embedded Style Config section before splitting fields
  working = working.replace(/(?:^|\s)Style\s*Config\s*:[\s\S]*$/i, "").trim();

  // Build regex to find all known inline label occurrences so wall-of-text submissions split cleanly
  const inlineLabelRegex = new RegExp(
    `(?:^|[\\n\\r]|(?<=\\s))(${KNOWN_INLINE_LABELS.map(escapeRegex).join("|")})\\s*:\\s*`,
    "gi"
  );

  const matches: Array<{ rawLabel: string; start: number; valueStart: number }> = [];
  let m: RegExpExecArray | null;
  while ((m = inlineLabelRegex.exec(working)) !== null) {
    matches.push({
      rawLabel: m[1].trim(),
      start: m.index,
      valueStart: m.index + m[0].length,
    });
  }

  const dedup = new Map<string, ParsedInquiryField>();
  const addField = (rawLabel: string, rawValue: string) => {
    if (isInternalArtifactKey(rawLabel)) return;
    const cleanVal = deduplicateValueText(rawValue);
    if (!cleanVal || isInternalConfigBlob(cleanVal)) return;
    const label = normalizeLabelForDisplay(rawLabel, cleanVal);
    if (isInternalArtifactKey(label)) return;
    const key = canonicalKeyForDedup(label);
    if (!dedup.has(key)) {
      dedup.set(key, { key, label, value: cleanVal });
    }
  };

  if (matches.length >= 2) {
    for (let i = 0; i < matches.length; i++) {
      const current = matches[i];
      const next = matches[i + 1];
      const slice = working.slice(current.valueStart, next ? next.start : working.length).trim();
      // If a known label slice contains additional unknown "Key:\nValue" lines, parse those too
      const subLines = slice.split("\n");
      const firstValueLines: string[] = [];
      let subIdx = 0;
      while (subIdx < subLines.length) {
        const line = subLines[subIdx].trim();
        if (
          subIdx > 0 &&
          /^[A-Za-z][A-Za-z0-9\s/?&()-]{1,50}:\s*/.test(line) &&
          !/^https?:\/\//i.test(line)
        ) {
          break;
        }
        firstValueLines.push(subLines[subIdx]);
        subIdx++;
      }
      addField(current.rawLabel, firstValueLines.join("\n"));

      // Parse any extra non-known label lines that followed inside this segment
      for (let j = subIdx; j < subLines.length; j++) {
        const line = subLines[j].trim();
        if (!line) continue;
        const colonIdx = line.indexOf(":");
        if (colonIdx > 0 && colonIdx < 60 && !/^https?:\/\//i.test(line)) {
          const k = line.slice(0, colonIdx).trim();
          let v = line.slice(colonIdx + 1).trim();
          if (!v && j + 1 < subLines.length && subLines[j + 1].trim() && !subLines[j + 1].trim().endsWith(":")) {
            v = subLines[j + 1].trim();
            j++;
          }
          addField(k, v);
        }
      }
    }
  } else {
    // Line-by-line fallback for custom labels ("Label:\nValue" or "Label: Value")
    const lines = working.split("\n").map((l) => l.trim());
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line) continue;
      if (/^(?:submitted form|form submission data|inquiry)\s*:/i.test(line)) {
        const rest = line.replace(/^inquiry\s*:\s*/i, "").trim();
        if (rest && line.toLowerCase().startsWith("inquiry:")) {
          // Handle compact "Inquiry: Venue • Dec 20, 2026 • 1 hr" lines gracefully
          const parts = rest.split(/\s*•\s*/).filter(Boolean);
          parts.forEach((part) => {
            if (/\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|\d{4}-\d{2}-\d{2})/i.test(part)) {
              addField("Event Date", part);
            } else if (/\b\d+\s*(?:hr|hrs|hour|hours|min)\b/i.test(part)) {
              addField("Coverage Duration", part);
            } else if (!dedup.has("location_venue")) {
              addField("Location / Venue", part);
            }
          });
        }
        continue;
      }

      const colonIdx = line.indexOf(":");
      if (colonIdx > 0 && colonIdx < 65 && !/^https?:\/\//i.test(line)) {
        const rawKey = line.slice(0, colonIdx).trim();
        let val = line.slice(colonIdx + 1).trim();
        if (!val && i + 1 < lines.length && lines[i + 1] && !lines[i + 1].endsWith(":")) {
          val = lines[i + 1].trim();
          i++;
        }
        addField(rawKey, val);
      }
    }
  }

  return {
    formTitle,
    entries: Array.from(dedup.values()),
  };
}

/**
 * Resilient parser for structured form/inquiry messages.
 * Supports both structured JSON payloads and legacy plain-text/HTML inquiry strings,
 * deduplicating repeated fields and stripping internal artifacts like Style Config.
 */
export function parseInquiryMessage(
  rawTextOrPayload: string | Record<string, unknown> | null | undefined,
  options: ParseInquiryOptions = {}
): ParsedInquiryMessage {
  const isObjectPayload =
    Boolean(rawTextOrPayload) && typeof rawTextOrPayload === "object" && !Array.isArray(rawTextOrPayload);

  const rawText = isObjectPayload
    ? JSON.stringify(rawTextOrPayload, null, 2)
    : String(rawTextOrPayload || "");

  const cleaned = isObjectPayload ? "" : stripHtmlAndEntities(rawText);

  const dedup = new Map<string, ParsedInquiryField>();
  let formTitle: string | undefined;

  if (isObjectPayload) {
    const { entries } = sanitizeFormSubmissionRecord(rawTextOrPayload as Record<string, unknown>);
    for (const entry of entries) dedup.set(entry.key, entry);
  } else if (cleaned) {
    // Check if the string itself is JSON
    const trimmed = cleaned.trim();
    if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
      try {
        const parsedJson = JSON.parse(trimmed);
        if (parsedJson && typeof parsedJson === "object") {
          const { entries } = sanitizeFormSubmissionRecord(parsedJson as Record<string, unknown>);
          for (const entry of entries) dedup.set(entry.key, entry);
        }
      } catch {
        // Fall through to text parser
      }
    }

    if (dedup.size === 0) {
      const extracted = extractFieldsFromRawText(cleaned);
      formTitle = extracted.formTitle;
      for (const entry of extracted.entries) dedup.set(entry.key, entry);
    }
  }

  // Merge optional questionnaireData without overwriting explicit message answers
  if (options.questionnaireData && typeof options.questionnaireData === "object") {
    const { entries } = sanitizeFormSubmissionRecord(options.questionnaireData);
    for (const entry of entries) {
      if (!dedup.has(entry.key)) {
        dedup.set(entry.key, entry);
      }
    }
  }

  const allFields = Array.from(dedup.values());

  // Determine whether this message is a structured form/inquiry submission
  const hasExplicitType = options.type === "form_submission";
  const hasFormHeader =
    /submitted form\s*:/i.test(cleaned) ||
    /form submission data\s*:/i.test(cleaned) ||
    /\bfield[_-]\d+/i.test(cleaned);
  const structuredFieldKeys = new Set([
    "event_date",
    "location_venue",
    "coverage_duration",
    "how_did_you_hear_about_us",
    "additional_details",
    "service",
    "budget",
    "guest_count",
  ]);
  const matchedStructuredCount = allFields.filter((f) => structuredFieldKeys.has(f.key)).length;
  const isInquiry =
    hasExplicitType ||
    isObjectPayload ||
    hasFormHeader ||
    matchedStructuredCount >= 2 ||
    (/^inquiry\s*:/i.test(cleaned) && allFields.length >= 1);

  const getVal = (key: string) => dedup.get(key)?.value;

  const clientName = getVal("full_name");
  const email = getVal("email");
  const phone = getVal("phone");
  const service =
    getVal("service") ||
    (options.fallbackService
      ? options.fallbackService.replace(/^Form Submission:\s*/i, "").trim()
      : undefined);

  const dateInfo = formatEditorialDate(getVal("event_date") || options.fallbackEventDate);
  const venue = getVal("location_venue");
  const coverageDuration = getVal("coverage_duration");
  const referralSource =
    getVal("how_did_you_hear_about_us") ||
    (options.fallbackLeadSource && !/^Embedded Form:/i.test(options.fallbackLeadSource)
      ? options.fallbackLeadSource
      : undefined);
  const budget = getVal("budget");
  const guestCount = getVal("guest_count");
  const additionalDetails = getVal("additional_details") || getVal("notes") || getVal("message");

  const coreKeys = new Set([
    "full_name",
    "email",
    "phone",
    "service",
    "event_date",
    "location_venue",
    "coverage_duration",
    "how_did_you_hear_about_us",
    "budget",
    "guest_count",
    "additional_details",
    "notes",
    "message",
  ]);

  const extraFields = allFields.filter((f) => !coreKeys.has(f.key));

  const sourceBadge =
    formTitle ||
    (options.fallbackLeadSource && /^Embedded Form:/i.test(options.fallbackLeadSource)
      ? "Embedded Form"
      : hasFormHeader
        ? "Website Inquiry"
        : "Client Inquiry");

  return {
    isInquiry,
    sourceBadge,
    formTitle,
    service,
    clientName,
    email,
    phone,
    eventDateFormatted: dateInfo.formatted,
    eventDateRaw: dateInfo.raw,
    venue,
    coverageDuration,
    referralSource,
    budget,
    guestCount,
    additionalDetails,
    extraFields,
    allFields,
    rawText: decodeHtmlEntities(rawText),
  };
}

/**
 * Splits a run-together "[Email] Subject...Hi Name, ..." string cleanly when
 * Gmail or legacy ingestion omitted the newline between subject and greeting.
 */
function splitInlineSubjectAndGreeting(text: string): { subject?: string; body: string } {
  const GREETING_RE =
    /^(.{4,140}?)\s+((?:Hi|Hello|Hey|Dear|Good\s+(?:morning|afternoon|evening))\s+[A-Z][a-zA-Z0-9' -]{0,30}[,!]|\bThank you for reaching out\b)([\s\S]*)$/;

  // 1. Check explicit "Subject: ..." line first
  const explicitSubj = text.match(/^Subject:\s*([^\n]+)\n+([\s\S]*)$/i);
  if (explicitSubj) {
    return {
      subject: explicitSubj[1].trim(),
      body: explicitSubj[2].trim(),
    };
  }

  // 2. Check first line followed by newline(s) and body (standard `[Email] <Subject>\n<Body>` format)
  const firstBreak = text.indexOf("\n");
  if (firstBreak > 0) {
    const firstLine = text.slice(0, firstBreak).trim();
    const rest = text.slice(firstBreak + 1).trim();

    // Even when later paragraphs have newlines, check if the first line ran the subject straight into the greeting
    const inlineOnFirstLine = firstLine.match(GREETING_RE);
    if (inlineOnFirstLine) {
      const firstBodyPara = `${inlineOnFirstLine[2]}${inlineOnFirstLine[3]}`.trim();
      return {
        subject: inlineOnFirstLine[1]
          .replace(/^Subject:\s*/i, "")
          .replace(/[-–—:]\s*$/, "")
          .trim(),
        body: rest ? `${firstBodyPara}\n\n${rest}` : firstBodyPara,
      };
    }

    if (firstLine.length > 0 && firstLine.length <= 160 && rest.length > 0) {
      return {
        subject: firstLine.replace(/^Subject:\s*/i, "").trim(),
        body: rest,
      };
    }
  }

  // 3. Single-line run-together subject + greeting (e.g. "We've received your submission: C.R Marx Hi Jodi, ...")
  const greetingBoundary = text.match(GREETING_RE);
  if (greetingBoundary) {
    return {
      subject: greetingBoundary[1]
        .replace(/^Subject:\s*/i, "")
        .replace(/[-–—:]\s*$/, "")
        .trim(),
      body: `${greetingBoundary[2]}${greetingBoundary[3]}`.trim(),
    };
  }

  return { body: text.trim() };
}

/**
 * Formats an outgoing, automated, or synced email message into structured header,
 * subject, greeting, clean paragraphs, and collapse metadata.
 */
export function parseEmailMessage(
  rawMessage: string | null | undefined,
  sender?: string | null,
  meta?: { channel?: string; subject?: string }
): ParsedEmailMessage {
  const cleaned = stripHtmlAndEntities(rawMessage || "");
  const hasEmailTag = /^\[Email(?:\s+Sent(?:\s+by\s+AI)?)?\]/i.test(cleaned);
  const isAiSent =
    /^\[Email Sent by AI\]/i.test(cleaned) || /\(ai\)/i.test(sender || "");

  const strippedTag = cleaned
    .replace(/^\[Email(?:\s+Sent(?:\s+by\s+AI)?)?\]\s*/i, "")
    .trim();

  const extracted = splitInlineSubjectAndGreeting(strippedTag);
  const subject = meta?.subject?.trim() || extracted.subject;
  let body = extracted.body || strippedTag;

  // Separate greeting from immediately following sentence if run together ("Hi Jodi, Thank you for...")
  let greeting: string | undefined;
  const greetingMatch = body.match(
    /^((?:Hi|Hello|Hey|Dear)\s+[^\n,!.]{1,40}[,!])\s+([\s\S]+)$/
  );
  if (greetingMatch) {
    greeting = greetingMatch[1].trim();
    body = greetingMatch[2].trim();
  }

  // Split into readable paragraphs, trimming noise and blank repetitions
  const paragraphs = body
    .split(/\n{2,}|\n(?=(?:Best|Warmly|Cheers|Thanks|Thank you|Regards|Sincerely|Sent from|Our team|We look forward))/i)
    .map((p) => p.replace(/[ \t]+/g, " ").trim())
    .filter(Boolean);

  const fullBody = [greeting, ...paragraphs].filter(Boolean).join("\n\n");

  const isAutoReply =
    /we['’]?ve received your submission|we have successfully received your submission|auto[- ]?reply|submission received|thank you for reaching out to/i.test(
      `${subject || ""} ${fullBody}`
    );

  const isEmail =
    hasEmailTag ||
    meta?.channel === "email" ||
    Boolean(subject) ||
    isAutoReply;

  const channelLabel: ParsedEmailMessage["channelLabel"] = isAutoReply
    ? "Auto-Reply"
    : isAiSent
      ? "AI Email"
      : "Email";

  // Show full email contents by default; only offer collapse on very long multi-paragraph emails
  const isCollapsible = fullBody.length > 900 || paragraphs.length > 6;
  const previewBody = isCollapsible
    ? `${fullBody.slice(0, 620).replace(/\s+\S*$/, "")}…`
    : fullBody;

  return {
    isEmail,
    isAutoReply,
    isAiSent,
    channelLabel,
    subject,
    greeting,
    paragraphs,
    fullBody,
    previewBody,
    isCollapsible,
  };
}
