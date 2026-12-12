import { stripHtmlAndEntities } from "./hub-utils";

export interface GmailFilterInput {
  from?: string;
  to?: string;
  subject?: string;
  listUnsubscribe?: string;
  autoSubmitted?: string;
  precedence?: string;
  xAutoResponseSuppress?: string;
  labelIds?: string[];
  studioEmail?: string;
}

const NOISE_LABELS = new Set([
  "CATEGORY_PROMOTIONS",
  "CATEGORY_SOCIAL",
  "CATEGORY_UPDATES",
  "CATEGORY_FORUMS",
  "SPAM",
  "TRASH",
  "DRAFT",
]);

const AUTOMATED_LOCAL_PARTS = [
  "noreply",
  "no-reply",
  "no_reply",
  "donotreply",
  "do-not-reply",
  "mailer-daemon",
  "postmaster",
  "bounces",
  "bounce",
  "notifications",
  "notification",
  "notify",
  "alerts",
  "alert",
  "newsletter",
  "newsletters",
  "marketing",
  "promo",
  "promotions",
  "updates",
  "digest",
  "automated",
  "auto-confirm",
  "billing",
  "receipts",
  "receipt",
  "calendar-notification",
  "invitations",
  "security",
  "account-security",
];

const NOISE_DOMAINS = [
  "facebookmail.com",
  "linkedin.com",
  "instagram.com",
  "mail.instagram.com",
  "pinterest.com",
  "tiktok.com",
  "twitter.com",
  "x.com",
  "stripe.com",
  "paypal.com",
  "e.paypal.com",
  "squareup.com",
  "square.com",
  "accounts.google.com",
  "google.com",
  "vercel.com",
  "github.com",
  "supabase.io",
  "supabase.com",
  "canva.com",
  "zoom.us",
  "docusign.net",
  "adobe.com",
  "shopify.com",
  "mailchimp.com",
  "klaviyo.com",
  "hubspot.com",
  "cloudflare.com",
  "amazon.com",
  "apple.com",
  "uber.com",
  "airbnb.com",
  "dropbox.com",
  "slack.com",
  "notion.so",
  "trello.com",
  "intuit.com",
  "quickbooks.com",
  "chase.com",
  "bankofamerica.com",
  "americanexpress.com",
  "usps.com",
  "ups.com",
  "fedex.com",
];

const AUTOMATED_SUBJECT_PATTERNS = [
  /^(automatic reply|auto:|out of office|ooo:)/i,
  /^(delivery status notification|undeliverable|mail delivery failed|returned mail)/i,
  /(security alert|verify your email|confirm your email|reset your password|two-factor|verification code|one-time passcode)/i,
  /(your receipt from|your order has shipped|statement is ready|monthly digest|weekly summary|unsubscribe)/i,
];

const PHOTOGRAPHY_INQUIRY_KEYWORDS = [
  /\bwedding\b/i,
  /\belopement\b/i,
  /\bengagement\b/i,
  /\bportrait(s)?\b/i,
  /\bphotoshoot\b/i,
  /\bphoto\s*shoot\b/i,
  /\bphotograph(y|er)\b/i,
  /\bvideograph(y|er)\b/i,
  /\bmaternity\b/i,
  /\bnewborn\b/i,
  /\bfamily\s+(session|photos|shoot)\b/i,
  /\bheadshot(s)?\b/i,
  /\bbridal\b/i,
  /\bproposal\b/i,
  /\bvenue\b/i,
  /\bavailability\b/i,
  /\bpricing\b/i,
  /\bpackages?\b/i,
  /\bbook(ing)?\b/i,
  /\binquir(y|ing)\b/i,
  /\bquote\b/i,
  /\bcoverage\b/i,
  /\bgallery\b/i,
];

export function extractEmailAddress(header?: string | null): string {
  if (!header) return "";
  const angleMatch = /<([^<>@\s]+@[^<>@\s]+)>/.exec(header);
  if (angleMatch?.[1]) return angleMatch[1].trim().toLowerCase();
  const bareMatch = /([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/.exec(header);
  return bareMatch?.[1] ? bareMatch[1].trim().toLowerCase() : "";
}

export function extractAllEmailAddresses(header?: string | null): string[] {
  if (!header) return [];
  const matches = header.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [];
  return Array.from(new Set(matches.map((m) => m.trim().toLowerCase())));
}

export function extractSenderName(header?: string | null): string {
  if (!header) return "";
  const trimmed = header.trim();
  const angleIdx = trimmed.indexOf("<");
  if (angleIdx > 0) {
    return trimmed
      .slice(0, angleIdx)
      .replace(/^["'\s]+|["'\s]+$/g, "")
      .trim();
  }
  const email = extractEmailAddress(trimmed);
  if (!email) return "";
  const local = email.split("@")[0].replace(/[._-]+/g, " ");
  return local
    .split(" ")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export function isAutomatedOrNoiseEmail(input: GmailFilterInput): boolean {
  const labels = input.labelIds || [];
  if (labels.some((l) => NOISE_LABELS.has(l))) return true;

  if (input.listUnsubscribe && input.listUnsubscribe.trim().length > 0) return true;
  if (input.autoSubmitted && input.autoSubmitted.trim().toLowerCase() !== "no") return true;
  if (input.precedence && /bulk|list|junk|auto/i.test(input.precedence)) return true;
  if (input.xAutoResponseSuppress && input.xAutoResponseSuppress.trim().length > 0) return true;

  const senderEmail = extractEmailAddress(input.from);
  if (!senderEmail) return true;

  const [localPart = "", domain = ""] = senderEmail.split("@");
  const normalizedLocal = localPart.toLowerCase();
  const normalizedDomain = domain.toLowerCase();

  if (
    AUTOMATED_LOCAL_PARTS.some(
      (token) =>
        normalizedLocal === token ||
        normalizedLocal.startsWith(`${token}+`) ||
        normalizedLocal.startsWith(`${token}.`) ||
        normalizedLocal.includes("noreply") ||
        normalizedLocal.includes("no-reply")
    )
  ) {
    return true;
  }

  if (
    NOISE_DOMAINS.some(
      (d) => normalizedDomain === d || normalizedDomain.endsWith(`.${d}`)
    )
  ) {
    return true;
  }

  const subj = (input.subject || "").trim();
  if (AUTOMATED_SUBJECT_PATTERNS.some((re) => re.test(subj))) {
    return true;
  }

  return false;
}

export function looksLikePhotographyLead(subject: string, body: string): boolean {
  const combined = `${subject}\n${body.slice(0, 1200)}`;
  let hits = 0;
  for (const re of PHOTOGRAPHY_INQUIRY_KEYWORDS) {
    if (re.test(combined)) hits++;
    if (hits >= 2) return true;
  }
  // Strong single-keyword match in subject line (e.g., "Wedding photography inquiry")
  if (/(wedding|elopement|photoshoot|photo\s*shoot|photographer|photography|videography|engagement\s+shoot|portrait\s+session)/i.test(subject)) {
    return true;
  }
  return false;
}

function decodeBase64Url(data?: string | null): string {
  if (!data) return "";
  try {
    const normalized = data.replace(/-/g, "+").replace(/_/g, "/");
    return Buffer.from(normalized, "base64").toString("utf8");
  } catch {
    return "";
  }
}

function findPartBody(payload: any, targetMime: string): string {
  if (!payload) return "";
  if (payload.mimeType === targetMime && payload.body?.data) {
    return decodeBase64Url(payload.body.data);
  }
  if (Array.isArray(payload.parts)) {
    for (const part of payload.parts) {
      const found = findPartBody(part, targetMime);
      if (found) return found;
    }
  }
  return "";
}

export function stripQuotedReplyChain(text: string): string {
  if (!text) return "";
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const kept: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    // Stop at classic Gmail / Apple Mail / Outlook quoted headers
    if (
      /^On\s.+wrote:\s*$/i.test(trimmed) ||
      /^-{2,}\s*Original Message\s*-{2,}$/i.test(trimmed) ||
      /^-{2,}\s*Forwarded message\s*-{2,}$/i.test(trimmed) ||
      /^From:\s.+$/i.test(trimmed) && i > 0 && /^Sent:\s.+$/i.test((lines[i + 1] || "").trim())
    ) {
      break;
    }

    // Stop at standard signature delimiter
    if (trimmed === "--" || trimmed === "-- ") {
      break;
    }

    // Skip quoted lines
    if (trimmed.startsWith(">")) {
      continue;
    }

    kept.push(line);
  }

  return kept
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function extractCleanEmailBody(payload: any, fallbackSnippet?: string | null): string {
  const plainPart = findPartBody(payload, "text/plain");
  const htmlPart = findPartBody(payload, "text/html");
  let rawText = "";

  // Prefer text/plain when substantive, otherwise decode text/html so HTML-only emails keep full body
  if (plainPart && plainPart.trim().length >= 25) {
    rawText = plainPart;
  } else if (htmlPart) {
    rawText = stripHtmlAndEntities(htmlPart, false);
  } else if (plainPart) {
    rawText = plainPart;
  }

  if (!rawText && payload?.body?.data) {
    const decoded = decodeBase64Url(payload.body.data);
    rawText = payload.mimeType === "text/html" ? stripHtmlAndEntities(decoded, false) : decoded;
  }

  const normalized = stripHtmlAndEntities(rawText || fallbackSnippet || "", false);
  const cleaned = stripQuotedReplyChain(normalized);
  const finalBody = cleaned || normalized || stripHtmlAndEntities(fallbackSnippet || "", false);
  return finalBody.length > 12000 ? `${finalBody.slice(0, 12000).trim()}…` : finalBody;
}

export function isStudioSender(lastContactBy?: string | null, companyName?: string | null): boolean {
  const who = (lastContactBy || "").trim().toLowerCase();
  if (!who) return true;
  if (
    who === "me" ||
    who === "studio" ||
    who === "admin" ||
    who === "you" ||
    who === "system" ||
    who.includes("vendor") ||
    who.includes("(ai)") ||
    who.includes("(note)") ||
    who.includes("(automation)") ||
    who.includes("automation") ||
    who.includes("photographer") ||
    who.includes("ai draft")
  ) {
    return true;
  }
  if (companyName && who === companyName.trim().toLowerCase()) {
    return true;
  }
  return false;
}
