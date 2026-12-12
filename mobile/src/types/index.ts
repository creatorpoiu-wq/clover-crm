export type ChecklistDeepLink =
  | 'CompanyInfo'
  | 'Integrations'
  | 'ContractsSetup'
  | 'PackagesSetup';

export interface SetupChecklistItem {
  id: 'company_info' | 'connect_gmail' | 'contracts_questionnaires' | 'packages_or_forms';
  title: string;
  subtitle: string;
  completed: boolean;
  skipped: boolean;
  deepLink: ChecklistDeepLink;
}

export interface SetupChecklistState {
  completedCount: number;
  totalCount: number;
  percent: number;
  wizardCompleted: boolean;
  snoozedUntil: string | null;
  skippedSteps: string[];
  items: SetupChecklistItem[];
}

export interface WorkspaceProfile {
  companyName: string;
  firstName: string;
  lastName: string;
  contactEmail: string;
  phone: string;
  website: string;
  timeZone: string;
  businessType: string;
  location: string;
  currency: string;
  baseRate: string;
  integrations: {
    gmailConnected: boolean;
    paymentsConnected: boolean;
    paymentProvider: 'stripe' | 'square' | 'paypal' | null;
    galleryPlatformConnected: boolean;
    galleryPlatform: string | null;
  };
}

export interface OnboardingPayload {
  profile: WorkspaceProfile;
  setupChecklist: SetupChecklistState;
}

export interface AuthUser {
  id: string;
  email: string;
  fullName?: string;
}

export interface InquiryItem {
  Inquiry_ID: number;
  Contact_ID: number;
  Package_ID?: number | null;
  Contact_Name: string;
  Email: string;
  Phone: string;
  Lead_Source?: string | null;
  Service_Type: string;
  Event_Date?: string | null;
  Pipeline_Stage: string;
  Estimated_Value?: number | null;
  Last_Contact_Date?: string | null;
  Last_Contact_By?: string | null;
  Message?: string | null;
  Proposal_Link?: string | null;
  Portal_Pin?: string | null;
  Status_Flag?: string;
}

export interface CommunicationItem {
  Comm_ID: number;
  Inquiry_ID: number;
  Last_Contact_Date: string;
  Last_Contact_By: string;
  Message: string;
  Proposal_Link?: string | null;
}

export interface ContactItem {
  Contact_ID: number;
  Name: string;
  Email?: string | null;
  Phone?: string | null;
  Lead_Source?: string | null;
  Status?: string | null;
  Company?: string | null;
  Address?: string | null;
  Package_Name?: string | null;
}

export interface CalendarEventItem {
  Inquiry_ID: number;
  Contact_Name: string;
  Event_Date: string;
  Pipeline_Stage: string;
  Service_Type: string;
  Event_Type: 'Inquiry' | 'Meeting' | 'SessionBooking' | string;
}

export interface StudioNotification {
  id: string;
  type: 'email' | 'form' | 'contract' | 'proposal' | 'payment' | 'overdue' | 'booking' | 'alert';
  category: 'messages' | 'bookings' | 'alerts';
  title: string;
  subtitle: string;
  time: string;
  href: string;
}

export interface ProposalItem {
  Proposal_ID: number;
  Title: string;
  Slug?: string | null;
  Status: string;
  Sent_At?: string | null;
  Accepted_At?: string | null;
  Created_At?: string | null;
  Custom_Notes?: string | null;
  Contacts?: { Contact_ID: number; Name: string; Email?: string } | null;
  Packages?: { Package_ID: number; Name: string; Price?: number } | null;
}

export interface GalleryItem {
  Gallery_ID: number;
  Title: string;
  Client_Name?: string | null;
  Event_Date?: string | null;
  Gallery_Type?: 'photos' | 'videos' | 'both' | string;
  Slug: string;
  Cover_Image?: string | null;
  Is_Published: boolean;
  Photo_Count?: number;
  Video_Count?: number;
  Created_At?: string;
}

export interface ExpenseItem {
  Expense_ID: number;
  Category: string;
  Amount: number;
  Expense_Date: string;
  Description?: string | null;
}

export interface DashboardFinanceSnapshot {
  totalRevenue: number;
  pendingRevenue: number;
  totalExpenses: number;
  netMargin: number;
}

export const PIPELINE_STAGES = [
  'New Inquiry',
  'Contacted',
  'Discovery/Consultation',
  'Proposal Sent',
  'Booked',
] as const;

export const CURRENCIES = ['USD', 'JMD', 'CAD', 'GBP', 'EUR', 'AUD'] as const;

export const BUSINESS_TYPES = [
  'Wedding & Portrait Photography',
  'Wedding Photography & Film',
  'Portrait & Lifestyle Studio',
  'Commercial & Brand Photography',
  'Events & Hospitality Media',
] as const;

export const EXPENSE_CATEGORIES = [
  'Gear & Equipment',
  'Travel & Lodging',
  'Crew & Second Shooters',
  'Client Delivery & Print Store',
  'Software & Marketing',
  'Studio Overhead',
] as const;
