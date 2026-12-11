export interface PortraitCustomQuestion {
  label: string;
  type: string;
  options: string[];
  required: boolean;
}

export interface PortraitPackageItem {
  name: string;
  price: number;
  description: string;
  features: string[];
  featured: boolean;
}

export interface PortraitWhatsNextStep {
  title: string;
  description: string;
}

export interface PortraitStepCopy {
  title: string;
  subtitle: string;
}

export interface PortraitSettingsState {
  heroHeadline: string;
  heroSubheadline: string;
  welcomeHeroHeadline: string;
  welcomeHeroSubheadline: string;
  welcomeHeroPhotoUrl: string;
  sessionTypes: string[];
  retainerAmount: number;
  customQuestions: PortraitCustomQuestion[];
  styleHeading: string;
  styleDescription: string;
  styleBullets: string[];
  stylePhotoUrl: string;
  packages: PortraitPackageItem[];
  whatsNextHeading: string;
  whatsNextSub: string;
  whatsNextSteps: PortraitWhatsNextStep[];
  paymentMethods: string[];
  paymentInstructions: string;
  venmoHandle: string;
  paypalLink: string;
  zelleContact: string;
  steps: PortraitStepCopy[];
  contractTemplateId: number | null;
  confirmationTitle: string;
  confirmationMessage: string;
  showWelcomePage: boolean;
  userId?: string;
}

export const PORTRAIT_PAYMENT_OPTIONS = [
  "Venmo",
  "PayPal",
  "Zelle",
  "Cash App",
  "Credit Card (Stripe)",
  "Bank Transfer",
  "Cash",
] as const;

export const PORTRAIT_STEP_META = [
  {
    index: 0,
    stepNumber: 1,
    shortLabel: "Calendar",
    badge: "Step 1 — Calendar",
    placementNote:
      "Shown at the top of Step 1 above your real-time availability calendar and session time-slot picker.",
  },
  {
    index: 1,
    stepNumber: 2,
    shortLabel: "Contract",
    badge: "Step 2 — Contract",
    placementNote:
      "Shown at the top of Step 2 above the portrait agreement and digital signature pad.",
  },
  {
    index: 2,
    stepNumber: 3,
    shortLabel: "Payment",
    badge: "Step 3 — Payment",
    placementNote:
      "Shown at the top of Step 3 above the retainer summary and your accepted payment methods.",
  },
] as const;

export const PORTRAIT_PAYMENT_PRESETS = [
  {
    id: "retainer-window",
    label: "+ 24h Retainer Window",
    snippet:
      "Please submit your retainer within 24 hours to hold your selected date and time.",
  },
  {
    id: "reference-note",
    label: "+ Reference Note Prompt",
    snippet:
      "Include your full name and session date in the payment memo/note so we can match your booking right away.",
  },
  {
    id: "non-refundable",
    label: "+ Retainer Policy",
    snippet:
      "Your retainer is non-refundable and applies directly toward your total portrait session balance.",
  },
  {
    id: "remaining-balance",
    label: "+ Balance Due Timing",
    snippet:
      "The remaining session balance is due on or before the day of your shoot.",
  },
] as const;

export const PORTRAIT_FUNNEL_DEFAULTS: PortraitSettingsState = {
  heroHeadline: "Let's plan your perfect session.",
  heroSubheadline: "Fill out the details below to start the booking process.",
  welcomeHeroHeadline: "Welcome to the Experience.",
  welcomeHeroSubheadline:
    "Thank you for inquiring! This guide outlines our signature style, transparent pricing, and the simple three-step process to secure your session.",
  welcomeHeroPhotoUrl: "",
  sessionTypes: [
    "Family Portrait",
    "Maternity",
    "Newborn",
    "Couples/Engagement",
    "Senior Portraits",
    "Headshots/Branding",
  ],
  retainerAmount: 100,
  customQuestions: [],
  styleHeading: "Candid. Timeless. Authentic.",
  styleDescription:
    "We specialize in capturing raw, authentic moments rather than stiff poses. Our editing style relies on true-to-life colors with a subtle cinematic warmth, ensuring your portraits look beautiful decades from now.",
  styleBullets: [
    "Natural light prioritization",
    "Guided, movement-based posing",
    "True-to-color editing aesthetic",
    "Focus on genuine emotion",
  ],
  stylePhotoUrl:
    "https://images.unsplash.com/photo-1494790108377-be9c29b29330?q=80&w=1887&auto=format&fit=crop",
  packages: [
    {
      name: "The Mini",
      price: 350,
      description: "Perfect for quick updates or headshots.",
      features: ["30 Minute Session", "15 Edited Images", "1 Location"],
      featured: false,
    },
    {
      name: "The Classic",
      price: 650,
      description: "The ideal balance for families and couples.",
      features: ["60 Minute Session", "50+ Edited Images", "Up to 2 Outfits"],
      featured: true,
    },
    {
      name: "The Extended",
      price: 950,
      description: "For editorial or multi-location shoots.",
      features: ["2 Hour Session", "100+ Edited Images", "Multiple Locations"],
      featured: false,
    },
  ],
  whatsNextHeading: "What happens next?",
  whatsNextSub: "Booking your session is a seamless, 3-step process.",
  whatsNextSteps: [
    {
      title: "Pick Your Date",
      description:
        "View my real-time calendar and select the exact date and time that works for you.",
    },
    {
      title: "Sign Digitally",
      description:
        "Review and sign your digital contract instantly to secure the legalities.",
    },
    {
      title: "Pay Retainer",
      description:
        "Submit your non-refundable retainer securely. Your date is officially locked in!",
    },
  ],
  paymentMethods: [],
  paymentInstructions:
    "Please send your retainer using one of the methods below. Your booking is not finalized until the retainer is received.",
  venmoHandle: "",
  paypalLink: "",
  zelleContact: "",
  steps: [
    {
      title: "Choose Your Experience",
      subtitle: "Select the date and time for your portrait session.",
    },
    {
      title: "Review & Sign Your Contract",
      subtitle: "Please review and sign the agreement below.",
    },
    {
      title: "Complete Your Booking",
      subtitle: "Secure your session by submitting the retainer.",
    },
  ],
  contractTemplateId: null,
  confirmationTitle: "Booking Confirmed!",
  confirmationMessage:
    "Your deposit has been received and your session is securely booked. We look forward to working with you!",
  showWelcomePage: true,
};
