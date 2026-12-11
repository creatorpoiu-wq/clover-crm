export interface CampaignStarterTemplate {
  id: string;
  label: string;
  badge: string;
  name: string;
  subject: string;
  body: string;
}

export const CAMPAIGN_PIPELINE_STAGES = [
  "New Inquiry",
  "Consultation Booked",
  "Proposal Sent",
  "Contract Signed",
  "Active Project",
  "Completed",
  "Lost",
] as const;

export const CAMPAIGN_STARTER_TEMPLATES: CampaignStarterTemplate[] = [
  {
    id: "mini-sessions",
    label: "Seasonal Mini Sessions",
    badge: "Promo",
    name: "Seasonal Mini Sessions Announcement",
    subject: "Limited spots open for Seasonal Mini Sessions, [Name]!",
    body: `Hi [Name],\n\nOur seasonal mini session dates are officially open for booking! These 25-minute sessions are perfect for couples, families, or updated portraits.\n\n<b>What's included:</b>\n• 25-minute guided portrait session\n• 15+ edited high-resolution photos in a private online gallery\n• Fast 7-day delivery\n\nSpots are limited and fill up quickly. Reply directly to this email or grab your preferred time slot on our booking page.\n\nWarmly,\nYour Studio Team`,
  },
  {
    id: "wedding-dates",
    label: "Remaining Wedding Dates",
    badge: "Weddings",
    name: "Remaining Wedding Dates Update",
    subject: "A few remaining wedding dates this season — still planning, [Name]?",
    body: `Hi [Name],\n\nWe hope wedding planning has been wonderful so far! We are reaching out because we have a handful of weekend dates remaining on our calendar for the upcoming season.\n\nIf you are still looking for timeless, editorial photography and film coverage, we would love to send over our updated collection guide and hop on a quick call.\n\nJust hit reply with your wedding date and venue — we'd love to celebrate with you!\n\nBest,\nYour Studio Team`,
  },
  {
    id: "print-store",
    label: "Past Client Print Store",
    badge: "Clients",
    name: "Past Client Print & Album Reminder",
    subject: "Bring your favorite photos off the screen, [Name]",
    body: `Hi [Name],\n\nIt's been such a joy capturing your memories! If you've been meaning to print your favorite frames or order an heirloom wedding album, your online gallery and Print Store are ready whenever you are.\n\n<b>Favorites to explore:</b>\n• Museum-grade fine art prints\n• Framed wall art ready to hang\n• Linen heirloom albums\n\nReply to this email if you need your gallery link resent or want help choosing sizes for your space.\n\nWarmly,\nYour Studio Team`,
  },
  {
    id: "lead-followup",
    label: "Warm Lead Check-In",
    badge: "Follow-Up",
    name: "Inquiry Check-In Campaign",
    subject: "Checking in on your upcoming shoot, [Name]",
    body: `Hi [Name],\n\nWe wanted to send a quick note to check in on your plans and see if you have any questions about our packages, timeline, or availability.\n\nNo rush at all — whenever you're ready, simply reply to this email and we'll pick up right where we left off.\n\nLooking forward to hearing from you,\nYour Studio Team`,
  },
];

/**
 * Normalizes stray whitespace before punctuation in campaign subject lines
 * (e.g. "Planning a wedding ?" -> "Planning a wedding?") without altering intentional copy.
 */
export function formatCampaignSubjectDisplay(rawSubject?: string | null): string {
  if (!rawSubject) return "(No subject)";
  const cleaned = rawSubject
    .trim()
    .replace(/\s+/g, " ")
    .replace(/\s+([?!.,;:])/g, "$1");
  return cleaned || "(No subject)";
}

/**
 * Formats audience_criteria JSON into a concise human-readable label.
 */
export function formatAudienceLabel(criteria?: { type?: string; value?: string | string[] } | null): string {
  if (!criteria || !criteria.type || criteria.type === "all") {
    return "All Emailable Contacts";
  }
  const values = Array.isArray(criteria.value)
    ? criteria.value.filter(Boolean)
    : criteria.value
      ? [criteria.value]
      : [];
  if (criteria.type === "pipeline") {
    return values.length > 0
      ? `Pipeline Stage: ${values.join(", ")}`
      : "Pipeline Stage";
  }
  if (criteria.type === "tags") {
    return values.length > 0 ? `Tag: ${values.join(", ")}` : "Tagged Contacts";
  }
  return "Custom Audience";
}

/**
 * Replaces supported variables (e.g. [Name]) in subject lines for live preview.
 */
export function renderCampaignPreviewSubject(
  rawSubject: string,
  sampleName = "Jodi"
): string {
  const trimmed = rawSubject.trim();
  if (!trimmed) return "(No subject line yet)";
  return trimmed.replace(/\[Name\]/gi, sampleName);
}

/**
 * Produces safe preview HTML from the campaign body:
 * - Strips script/iframe/event-handler markup for preview safety
 * - Replaces [Name] with the sample contact name (e.g. "Jodi")
 * - Preserves line breaks cleanly so plain text + inline HTML tags render accurately
 */
export function renderCampaignPreviewHtml(
  rawBody: string,
  sampleName = "Jodi"
): string {
  if (!rawBody.trim()) {
    return '<p style="color:#94a3b8;font-style:italic;margin:0;">Start typing your email body or pick a starter template to see a live preview here.</p>';
  }

  let sanitized = rawBody
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
    .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, "")
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/javascript:/gi, "");

  sanitized = sanitized.replace(/\[Name\]/gi, sampleName);

  const hasBlockTags = /<(p|div|table|ul|ol|h[1-6])\b/i.test(sanitized);
  if (!hasBlockTags) {
    sanitized = sanitized.replace(/\r?\n/g, "<br/>");
  }

  return sanitized;
}
