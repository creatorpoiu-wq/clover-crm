export interface FunnelStepCopy {
  title: string;
  subtitle: string;
}

export interface WhatsNextStepItem {
  title: string;
  description: string;
}

export interface BookingFunnelSettingsState {
  welcomeHeroHeadline: string;
  welcomeHeroSubheadline: string;
  coverImage: string;
  styleHeading: string;
  styleDescription: string;
  styleBullets: string[];
  styleMediaType: string;
  stylePhotoUrl: string;
  styleVideo1Url: string;
  styleVideo2Url: string;
  investmentHeadline: string;
  investmentDescription: string;
  whatsNextHeading: string;
  whatsNextSub: string;
  whatsNextSteps: WhatsNextStepItem[];
  steps: FunnelStepCopy[];
  addons: Array<{ id: string; name: string; desc: string; price: number }>;
  paymentMethods: Array<{
    id: string;
    name: string;
    details: string;
    enabled: boolean;
  }>;
  confirmationTitle: string;
  confirmationMessage: string;
  contractTemplateId: number | null;
  questionnaireTemplateId: number | null;
  requireReceiptUpload: boolean;
  retainerAmount?: number;
  retainerType?: string;
  userId?: string;
}

export const FUNNEL_STEP_META = [
  {
    index: 0,
    stepNumber: 1,
    shortLabel: "Client Info",
    badge: "Step 1 — Client Info",
    placementNote:
      'Shown at the top of Step 1 (Name, Email & Phone) right after clients click "Book Your Wedding Now" on the Welcome Guide.',
  },
  {
    index: 1,
    stepNumber: 2,
    shortLabel: "Questionnaire",
    badge: "Step 2 — Questionnaire",
    placementNote:
      "Shown at the top of Step 2 directly above your assigned Wedding Questionnaire template fields.",
  },
  {
    index: 2,
    stepNumber: 3,
    shortLabel: "Contract",
    badge: "Step 3 — Contract",
    placementNote:
      "Shown at the top of Step 3 above the auto-populated digital agreement and signature pad.",
  },
  {
    index: 3,
    stepNumber: 4,
    shortLabel: "Payment",
    badge: "Step 4 — Payment",
    placementNote:
      "Shown at the top of Step 4 above the invoice summary, retainer calculation, and checkout buttons.",
  },
] as const;

export const BOOKING_FUNNEL_DEFAULTS: BookingFunnelSettingsState = {
  // General Intro
  welcomeHeroHeadline: "Welcome to the Experience.",
  welcomeHeroSubheadline:
    "Thank you for inquiring! We are thrilled to be part of your special journey. This guide outlines our signature style and the simple process to secure your date.",
  coverImage: "",
  // Signature Style
  styleHeading: "Candid. Timeless. Authentic.",
  styleDescription:
    "We specialize in capturing raw, authentic moments rather than stiff poses. Our editing style relies on true-to-life colors with a subtle cinematic warmth, ensuring your photos look beautiful decades from now.",
  styleBullets: [
    "Natural light prioritization",
    "Guided, movement-based posing",
    "True-to-color editing aesthetic",
    "Focus on genuine emotion",
  ],
  styleMediaType: "image",
  stylePhotoUrl:
    "https://images.unsplash.com/photo-1494790108377-be9c29b29330?q=80&w=1887&auto=format&fit=crop",
  styleVideo1Url: "",
  styleVideo2Url: "",
  // Investment
  investmentHeadline: "Transparent, all-inclusive pricing.",
  investmentDescription:
    "No hidden fees. Select the collection that best suits your vision for the big day.",
  // What's Next (aligned to the 4-step live checkout flow)
  whatsNextHeading: "What happens next?",
  whatsNextSub: "Booking your wedding is a seamless, 4-step process.",
  whatsNextSteps: [
    {
      title: "Share Your Details",
      description:
        "Enter your contact information so we can personalize your booking and client portal.",
    },
    {
      title: "Event Questionnaire",
      description:
        "Tell us about your wedding timeline, venue, and key moments so we can prepare your agreement.",
    },
    {
      title: "Sign Digitally",
      description:
        "Review and sign your digital contract online in seconds to lock in your coverage terms.",
    },
    {
      title: "Pay Retainer",
      description:
        "Submit your retainer securely online. Your wedding date is officially reserved!",
    },
  ],
  // 4-Step Client Checkout Copy (matches live /booking progress bar)
  steps: [
    {
      title: "Let's Get Started",
      subtitle:
        "Please provide your contact details before we begin the booking process.",
    },
    {
      title: "Tell Us About Your Day",
      subtitle: "Help us prepare the perfect agreement for your event.",
    },
    {
      title: "Review & Sign Your Contract",
      subtitle:
        "Please fill out any required fields and sign the agreement below.",
    },
    {
      title: "Complete Your Booking",
      subtitle: "Secure your date by submitting the 50% retainer.",
    },
  ],
  addons: [],
  paymentMethods: [],
  confirmationTitle: "Booking Confirmed!",
  confirmationMessage:
    "Your deposit has been received and your contract is securely signed. We are officially locked in!",
  contractTemplateId: null,
  questionnaireTemplateId: null,
  requireReceiptUpload: false,
};

export const PROPOSAL_EMAIL_DEFAULTS = {
  subject: "Your Booking Proposal is Ready",
  greeting: "Hello [Name],",
  body: "We are excited to work with you! Your customised booking proposal is ready. Please click the button below to complete your questionnaire, sign your contract, and finalise your booking deposit.",
  ctaText: "View Booking Proposal",
};
