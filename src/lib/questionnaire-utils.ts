export interface QuestionnaireField {
  Field_ID: number;
  Template_ID: number;
  Label: string;
  Type: string;
  Options: string;
  Is_Required: boolean;
  Order_Index: number;
}

export interface ParsedQuestionPrompt {
  /** Clean, normalized main question prompt */
  prompt: string;
  /** Optional separated helper hint or option examples (e.g. from trailing parentheses) */
  helper?: string;
  /** Whether normalization cleaned spacing/punctuation compared to the raw label */
  wasNormalized: boolean;
}

export type QuestionSectionId = "core" | "style_timeline" | "family_moments" | "other";

export interface QuestionSectionMeta {
  id: QuestionSectionId;
  title: string;
  shortLabel: string;
  description: string;
  badgeClass: string;
}

export const QUESTION_SECTIONS: QuestionSectionMeta[] = [
  {
    id: "core",
    title: "Core Event Details",
    shortLabel: "Core Event",
    description: "Wedding date, venues, planner/coordinator contacts, and logistics.",
    badgeClass: "bg-teal-50 text-teal-800 border-teal-200/80",
  },
  {
    id: "style_timeline",
    title: "Style, Guests & Timeline",
    shortLabel: "Style & Timeline",
    description: "Photography aesthetic, guest count, coverage schedule, and lighting.",
    badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200/80",
  },
  {
    id: "family_moments",
    title: "Family Dynamics, Vows & First Look",
    shortLabel: "Family & Moments",
    description: "Family groupings, sensitivities, first look plans, vows, and must-have moments.",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200/80",
  },
  {
    id: "other",
    title: "Additional Details",
    shortLabel: "General",
    description: "Custom studio questions and open-ended notes.",
    badgeClass: "bg-slate-100 text-slate-600 border-slate-200/80",
  },
];

/**
 * Normalizes punctuation/spacing in a question label and separates trailing parenthetical
 * helper hints or example lists (e.g. "(e.g., candid, editorial, classic)") from the main prompt.
 */
export function parseQuestionPrompt(rawLabel?: string | null): ParsedQuestionPrompt {
  const original = String(rawLabel || "");
  if (!original.trim()) {
    return { prompt: "", wasNormalized: false };
  }

  let cleaned = original
    .replace(/\s+/g, " ")
    .replace(/\s+([?!,:;])/g, "$1")
    .replace(/\(\s+/g, "(")
    .replace(/\s+\)/g, ")")
    .trim();

  let prompt = cleaned;
  let helper: string | undefined;

  // Extract trailing parenthetical hint/examples when preceded by a real prompt (>= 12 chars)
  const parenMatch = cleaned.match(/^(.{10,}?)\s*\(([^()]{4,})\)\s*([?!.]?)$/);
  if (parenMatch) {
    const base = parenMatch[1].trim();
    const inner = parenMatch[2].trim();
    const trailingPunct = parenMatch[3] || "";
    prompt = trailingPunct && !/[?!.:]$/.test(base) ? `${base}${trailingPunct}` : base;
    helper = inner;
  } else {
    // Also check "Prompt? e.g. ..." or "Prompt - e.g. ..."
    const egMatch = cleaned.match(/^(.{10,}?[?!.])\s+((?:e\.g\.|ex\.|example|for example|hint|note|optional)[^]*)$/i);
    if (egMatch) {
      prompt = egMatch[1].trim();
      helper = egMatch[2].trim();
    }
  }

  // Final spacing cleanup
  prompt = prompt.replace(/\s+([?!,:;])/g, "$1").trim();

  return {
    prompt,
    helper,
    wasNormalized: cleaned !== original.trim() || Boolean(helper),
  };
}

/**
 * Normalizes a label string in place when saving from the builder (fixes double spaces
 * and stray spaces before punctuation without altering meaning).
 */
export function normalizeQuestionLabelText(raw: string): string {
  return raw
    .replace(/\s+/g, " ")
    .replace(/\s+([?!,:;])/g, "$1")
    .replace(/\(\s+/g, "(")
    .replace(/\s+\)/g, ")")
    .trim();
}

/**
 * Classifies a wedding/portrait questionnaire prompt into a logical studio section
 * without requiring extra database columns or breaking flat ordering.
 */
export function classifyQuestionSection(label?: string | null): QuestionSectionMeta {
  const lower = (label || "").toLowerCase();

  // Family Dynamics, Vows & First Look
  if (
    /\b(family|dynamic|divorce|sensitive|first\s*look|vow|aisle|ceremony\s*moment|must[- ]?have|tradition|cultural|surprise|toast|speech|parent|bridal\s*party|groomsmen|bridesmaid|vip|heirloom|memorial|emotional)\b/.test(
      lower
    )
  ) {
    return QUESTION_SECTIONS[2];
  }

  // Style, Guests & Timeline
  if (
    /\b(style|vibe|aesthetic|edit|mood|candid|editorial|posed|guest|count|attendee|timeline|schedule|hour|coverage|duration|getting\s*ready|sunset|golden\s*hour|cocktail|reception\s*start|start\s*time|end\s*time|music|dj|band|color\s*palette|theme|pinterest|inspiration)\b/.test(
      lower
    )
  ) {
    return QUESTION_SECTIONS[1];
  }

  // Core Event Details
  if (
    /\b(date|venue|location|address|ceremony|reception|planner|coordinator|vendor|partner|fianc|bride|groom|couple|name|email|phone|contact|event|wedding|session|city|hotel|church)\b/.test(
      lower
    )
  ) {
    return QUESTION_SECTIONS[0];
  }

  return QUESTION_SECTIONS[3];
}

export function getAnswerFormatLabel(type: string, options?: string): string {
  switch (type) {
    case "textarea":
      return "Paragraph";
    case "select": {
      const count = (options || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean).length;
      return count > 0 ? `Dropdown (${count} options)` : "Dropdown";
    }
    case "date":
      return "Date Picker";
    case "checkbox":
      return "Checkbox (Yes/No)";
    case "email":
      return "Email";
    case "tel":
      return "Phone";
    default:
      return "Short Answer";
  }
}
