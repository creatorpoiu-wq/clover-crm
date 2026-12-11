export interface BuilderFormField {
  id: string;
  type: string;
  label: string;
  description?: string;
  required: boolean;
  width?: "full" | "half";
  options?: string[];
  inputBgColor?: string;
  fieldBorderRadius?: string;
  buttonBorderRadius?: string;
  labelColor?: string;
  inputTextColor?: string;
  fontFamily?: string;
  scheduleLink?: string;
  scheduleButtonText?: string;
  autoReplySubject?: string;
}

export interface DashboardFormSummary {
  id: string;
  title: string;
  description: string;
  fields?: BuilderFormField[];
  theme_color: string;
  submit_text?: string;
  success_message?: string;
  auto_reply_message?: string | null;
  questionnaire_link?: string | null;
  questionnaire_button_text?: string | null;
  created_at: string;
  field_count?: number;
  submission_count?: number;
  has_auto_reply?: boolean;
  structured_field_labels?: string[];
}

export interface PhotographyFieldPreset {
  key: string;
  label: string;
  shortLabel: string;
  type: string;
  required: boolean;
  width: "full" | "half";
  description?: string;
  options?: string[];
  badgeHint: string;
}

/**
 * Structured photography inquiry field presets whose labels parse directly into
 * Clover's Inbox & Hub thread summaries and Contact Detail inquiry briefs.
 */
export const PHOTOGRAPHY_FIELD_PRESETS: PhotographyFieldPreset[] = [
  {
    key: "service_type",
    shortLabel: "Service Type",
    label: "Select Your Service",
    type: "select",
    required: true,
    width: "half",
    options: [
      "Weddings",
      "Engagement / Couples",
      "Portrait Session",
      "Elopement",
      "Birthday / Event",
    ],
    badgeHint: "Maps to project service pill",
  },
  {
    key: "event_date",
    shortLabel: "Event / Session Date",
    label: "Event Date",
    type: "date",
    required: true,
    width: "half",
    badgeHint: "Maps to calendar & inquiry brief",
  },
  {
    key: "venue",
    shortLabel: "Venue / Location",
    label: "Location / Venue",
    type: "text",
    required: false,
    width: "half",
    description: "Ceremony venue, resort, or city",
    badgeHint: "Shown in Inbox & Contact brief",
  },
  {
    key: "coverage",
    shortLabel: "Coverage Duration",
    label: "Coverage Duration",
    type: "select",
    required: false,
    width: "half",
    options: [
      "1 Hour",
      "2 Hours",
      "4 Hours",
      "6 Hours",
      "8 Hours (Full Day)",
      "10+ Hours",
    ],
    badgeHint: "Shown in Inquiry Summary",
  },
  {
    key: "lead_source",
    shortLabel: "Lead Source",
    label: "How did you hear about us?",
    type: "select",
    required: false,
    width: "full",
    options: [
      "Instagram",
      "Google Search",
      "Friend / Referral",
      "Planner / Venue",
      "ChatGPT",
      "Other",
    ],
    badgeHint: "Tracks client attribution",
  },
  {
    key: "details",
    shortLabel: "Additional Details",
    label: "Additional Details",
    type: "textarea",
    required: false,
    width: "full",
    description: "Tell us about your vision, timeline, or special moments.",
    badgeHint: "Shown as client notes",
  },
];

export interface FormStarterTemplate {
  id: string;
  name: string;
  tagline: string;
  badge: string;
  accentColor: string;
  build: () => Partial<DashboardFormSummary>;
}

export const FORM_STARTER_TEMPLATES: FormStarterTemplate[] = [
  {
    id: "wedding-inquiry",
    name: "Wedding Inquiry",
    tagline: "Full lead-capture form with event date, venue, coverage hours, and referral source.",
    badge: "Most Popular",
    accentColor: "#0f766e",
    build: () => ({
      title: "Wedding Inquiry Form",
      description:
        "Tell us about your wedding day and we will check availability and send our collection guide.",
      theme_color: "#0f172a",
      submit_text: "Check Availability",
      success_message:
        "Thank you for reaching out! We've received your inquiry and will reply within 24 hours.",
      auto_reply_message:
        "Thank you so much for inquiring! We've received your wedding details and will be in touch within 24 hours with availability and next steps.",
      fields: [
        { id: "full_name", type: "name", label: "Full Name", required: true, width: "half" },
        { id: "email", type: "email", label: "Email Address", required: true, width: "half" },
        { id: "phone", type: "phone", label: "Phone", required: false, width: "half" },
        {
          id: "service",
          type: "select",
          label: "Select Your Service",
          required: true,
          width: "half",
          options: ["Weddings", "Elopement", "Engagement / Couples", "Destination Wedding"],
        },
        { id: "event_date", type: "date", label: "Event Date", required: true, width: "half" },
        {
          id: "coverage",
          type: "select",
          label: "Coverage Duration",
          required: false,
          width: "half",
          options: ["4 Hours", "6 Hours", "8 Hours (Full Day)", "10+ Hours"],
        },
        {
          id: "venue",
          type: "text",
          label: "Location / Venue",
          description: "Ceremony or reception venue",
          required: false,
          width: "half",
        },
        {
          id: "lead_source",
          type: "select",
          label: "How did you hear about us?",
          required: false,
          width: "half",
          options: ["Instagram", "Google Search", "Friend / Referral", "Planner / Venue", "Other"],
        },
        {
          id: "notes",
          type: "textarea",
          label: "Additional Details",
          description: "Share your vision, guest count, or anything special you are planning.",
          required: false,
          width: "full",
        },
      ],
    }),
  },
  {
    id: "portrait-session",
    name: "Portrait & Lifestyle Inquiry",
    tagline: "Streamlined intake for couples, maternity, family, or branding sessions.",
    badge: "Sessions",
    accentColor: "#6366f1",
    build: () => ({
      title: "Portrait Session Inquiry",
      description: "Share your preferred date, session type, and location ideas.",
      theme_color: "#1e293b",
      submit_text: "Request Session Info",
      success_message:
        "Thanks for inquiring! We'll send over open dates and session details shortly.",
      fields: [
        { id: "full_name", type: "name", label: "Full Name", required: true, width: "half" },
        { id: "email", type: "email", label: "Email Address", required: true, width: "half" },
        { id: "phone", type: "phone", label: "Phone", required: false, width: "half" },
        {
          id: "service",
          type: "select",
          label: "Select Your Service",
          required: true,
          width: "half",
          options: ["Engagement / Couples", "Portrait Session", "Family", "Maternity", "Branding"],
        },
        { id: "event_date", type: "date", label: "Event Date", required: false, width: "half" },
        { id: "venue", type: "text", label: "Location / Venue", required: false, width: "half" },
        {
          id: "lead_source",
          type: "select",
          label: "How did you hear about us?",
          required: false,
          width: "full",
          options: ["Instagram", "Google Search", "Friend / Referral", "Other"],
        },
        {
          id: "notes",
          type: "textarea",
          label: "Additional Details",
          required: false,
          width: "full",
        },
      ],
    }),
  },
  {
    id: "quick-contact",
    name: "General Contact Form",
    tagline: "Minimal embeddable form for website contact pages and quick studio inquiries.",
    badge: "Minimal",
    accentColor: "#334155",
    build: () => ({
      title: "New Contact Form",
      description: "Please fill out the form below to get in touch.",
      theme_color: "#0f172a",
      submit_text: "Send Message",
      success_message: "Thank you! Your message has been received.",
      fields: [
        { id: "name", type: "name", label: "Full Name", required: true, width: "half" },
        { id: "email", type: "email", label: "Email Address", required: true, width: "half" },
        { id: "phone", type: "phone", label: "Phone", required: false, width: "full" },
        {
          id: "message",
          type: "textarea",
          label: "Additional Details",
          required: true,
          width: "full",
        },
      ],
    }),
  },
];

export function buildEmbedSnippet(hostUrl: string, formId: string): string {
  return `<iframe id="crm-form-${formId}" src="${hostUrl}/embed/form/${formId}" width="100%" style="border:none; background:transparent; overflow:hidden;" scrolling="no"></iframe>
<script>
  window.addEventListener("message", function(e) {
    if (e.data && e.data.type === "crm-form-resize" && e.data.id === "${formId}") {
      document.getElementById("crm-form-${formId}").style.height = e.data.height + "px";
    }
  });
</script>`;
}

export function detectStructuredFieldTags(fields?: BuilderFormField[] | null): string[] {
  if (!Array.isArray(fields)) return [];
  const tags: string[] = [];
  const labels = fields
    .filter((f) => f && f.type !== "_style_config")
    .map((f) => (f.label || "").toLowerCase());

  if (labels.some((l) => l.includes("service") || l.includes("package") || l.includes("session"))) {
    tags.push("Service");
  }
  if (labels.some((l) => l.includes("date"))) {
    tags.push("Event Date");
  }
  if (labels.some((l) => l.includes("venue") || l.includes("location"))) {
    tags.push("Venue");
  }
  if (labels.some((l) => l.includes("coverage") || l.includes("length") || l.includes("hour"))) {
    tags.push("Coverage");
  }
  if (labels.some((l) => l.includes("hear") || l.includes("referral") || l.includes("source"))) {
    tags.push("Lead Source");
  }
  return tags;
}
