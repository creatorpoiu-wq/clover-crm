import {
  CalendarEventItem,
  CommunicationItem,
  ContactItem,
  DashboardFinanceSnapshot,
  ExpenseItem,
  GalleryItem,
  InquiryItem,
  OnboardingPayload,
  ProposalItem,
  StudioNotification,
} from '../../types';
import { apiRequest, getCloverApiBaseUrl } from './client';

/**
 * Strips raw HTML tags/entities and formats form-submission blobs into clean 1-line previews.
 */
export function formatMessagePreview(raw?: string | null): string {
  if (!raw) return 'No messages yet.';
  const cleaned = raw
    .replace(/<br\s*\/?>/gi, ' • ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return 'No messages yet.';

  if (/submitted form:|form submission data:/i.test(cleaned)) {
    const venueMatch = cleaned.match(/(?:location\s*\/?\s*venue|venue)\s*:\s*([^•\n,]+)/i);
    const dateMatch = cleaned.match(/(?:event\s*date|date)\s*:\s*([^•\n,]+)/i);
    const serviceMatch = cleaned.match(/(?:select your service|service)\s*:\s*([^•\n,]+)/i);
    const parts = [
      serviceMatch?.[1]?.trim(),
      venueMatch?.[1]?.trim(),
      dateMatch?.[1]?.trim(),
    ].filter(Boolean);
    if (parts.length > 0) {
      return `Inquiry: ${parts.join(' • ')}`;
    }
    return 'New structured inquiry form submission';
  }

  return cleaned.length > 140 ? `${cleaned.slice(0, 137)}…` : cleaned;
}

export const cloverApi = {
  // --- Onboarding & Setup Checklist ---
  async fetchOnboarding(): Promise<OnboardingPayload> {
    const res = await apiRequest<{
      success: boolean;
      profile: OnboardingPayload['profile'];
      setupChecklist: OnboardingPayload['setupChecklist'];
    }>('/api/mobile/onboarding');
    return {
      profile: res.profile,
      setupChecklist: res.setupChecklist,
    };
  },

  async updateOnboarding(patch: {
    companyName?: string;
    firstName?: string;
    lastName?: string;
    contactEmail?: string;
    phone?: string;
    website?: string;
    timeZone?: string;
    location?: string;
    businessType?: string;
    currency?: string;
    baseRate?: string;
    wizardCompleted?: boolean;
    snoozedUntil?: string | null;
    skipStep?: string;
    skippedSteps?: string[];
    integrations?: {
      stripeConnected?: boolean;
      galleryPlatformConnected?: boolean;
      galleryPlatform?: string | null;
      enableSquare?: boolean;
      enablePaypal?: boolean;
    };
  }): Promise<OnboardingPayload> {
    const res = await apiRequest<{
      success: boolean;
      profile: OnboardingPayload['profile'];
      setupChecklist: OnboardingPayload['setupChecklist'];
    }>('/api/mobile/onboarding', {
      method: 'PATCH',
      body: patch,
    });
    return {
      profile: res.profile,
      setupChecklist: res.setupChecklist,
    };
  },

  getGmailOAuthUrl(): string {
    return `${getCloverApiBaseUrl()}/api/gmail/auth`;
  },

  // --- Inquiries / Pipeline / Hub ---
  async fetchInquiries(): Promise<InquiryItem[]> {
    const res = await apiRequest<{ success: boolean; inquiries: InquiryItem[] }>('/api/inquiries');
    return res.inquiries || [];
  },

  async updateInquiryStage(inquiryId: number, pipelineStage: string): Promise<void> {
    await apiRequest('/api/inquiries', {
      method: 'PUT',
      body: { id: inquiryId, Pipeline_Stage: pipelineStage },
    });
  },

  async createLeadInquiry(input: {
    name: string;
    email?: string;
    phone?: string;
    serviceType: string;
    eventDate?: string;
    estimatedValue?: string;
    notes?: string;
    leadSource?: string;
  }): Promise<void> {
    await apiRequest('/api/booking', {
      method: 'POST',
      body: {
        ...input,
        leadSource: input.leadSource || 'Clover Mobile',
      },
    });
  },

  // --- Communications / Replies ---
  async fetchCommunications(inquiryId: number): Promise<CommunicationItem[]> {
    const res = await apiRequest<{ success: boolean; communications: CommunicationItem[] }>(
      `/api/communications?inquiryId=${encodeURIComponent(String(inquiryId))}`
    );
    return res.communications || [];
  },

  async sendReply(params: {
    inquiryId: number;
    toEmail?: string;
    subject?: string;
    message: string;
    sendEmail?: boolean;
  }): Promise<void> {
    if (params.sendEmail && params.toEmail) {
      await apiRequest('/api/send-email', {
        method: 'POST',
        body: {
          to: params.toEmail,
          subject: params.subject || 'Following up from your photography studio',
          body: params.message,
          inquiryId: params.inquiryId,
        },
      });
      return;
    }

    await apiRequest('/api/communications', {
      method: 'POST',
      body: {
        inquiryId: params.inquiryId,
        contactDate: new Date().toISOString(),
        contactBy: 'Studio',
        message: params.message,
      },
    });
  },

  // --- Contacts ---
  async fetchContacts(): Promise<ContactItem[]> {
    const res = await apiRequest<{ success: boolean; contacts: ContactItem[] }>('/api/contacts');
    return res.contacts || [];
  },

  // --- Calendar & Notifications ---
  async fetchCalendarEvents(): Promise<CalendarEventItem[]> {
    const res = await apiRequest<{ success: boolean; events?: CalendarEventItem[] }>(
      '/api/calendar'
    );
    return res.events || [];
  },

  async fetchNotifications(): Promise<StudioNotification[]> {
    const res = await apiRequest<{ success: boolean; notifications?: StudioNotification[] }>(
      '/api/notifications'
    );
    return res.notifications || [];
  },

  // --- Proposals ---
  async fetchProposals(): Promise<ProposalItem[]> {
    const res = await apiRequest<{ success: boolean; proposals?: ProposalItem[] }>(
      '/api/proposals'
    );
    return res.proposals || [];
  },

  buildProposalShareUrl(proposal: ProposalItem, customDomain?: string | null): string {
    const host = customDomain
      ? `https://${customDomain.replace(/^https?:\/\//, '').replace(/\/+$/, '')}`
      : getCloverApiBaseUrl();
    return `${host}/proposal/${proposal.Slug || proposal.Proposal_ID}`;
  },

  // --- Galleries ---
  async fetchGalleries(): Promise<{ galleries: GalleryItem[]; customDomain: string | null }> {
    const res = await apiRequest<{
      success: boolean;
      data?: GalleryItem[];
      customDomain?: string | null;
    }>('/api/galleries');
    return {
      galleries: res.data || [],
      customDomain: res.customDomain || null,
    };
  },

  buildGalleryShareUrl(gallery: GalleryItem, customDomain?: string | null): string {
    const host = customDomain
      ? `https://${customDomain.replace(/^https?:\/\//, '').replace(/\/+$/, '')}`
      : getCloverApiBaseUrl();
    return `${host}/gallery/${gallery.Slug}`;
  },

  // --- Finance & Expenses ---
  async fetchExpenses(): Promise<ExpenseItem[]> {
    const res = await apiRequest<{ success: boolean; expenses?: ExpenseItem[] }>('/api/expenses');
    return res.expenses || [];
  },

  async logExpense(input: {
    category: string;
    amount: number;
    date: string;
    description?: string;
  }): Promise<void> {
    await apiRequest('/api/expenses', {
      method: 'POST',
      body: input,
    });
  },

  async fetchFinanceSnapshot(expenses: ExpenseItem[]): Promise<DashboardFinanceSnapshot> {
    const totalExpenses = expenses.reduce((sum, e) => sum + Number(e.Amount || 0), 0);
    try {
      const dash = await apiRequest<{
        success: boolean;
        stats?: { totalRevenue?: number; pendingRevenue?: number };
        totalRevenue?: number;
        pendingRevenue?: number;
      }>('/api/dashboard');
      const totalRevenue = Number(dash.stats?.totalRevenue ?? dash.totalRevenue ?? 0);
      const pendingRevenue = Number(dash.stats?.pendingRevenue ?? dash.pendingRevenue ?? 0);
      return {
        totalRevenue,
        pendingRevenue,
        totalExpenses,
        netMargin: totalRevenue - totalExpenses,
      };
    } catch {
      return {
        totalRevenue: 0,
        pendingRevenue: 0,
        totalExpenses,
        netMargin: -totalExpenses,
      };
    }
  },

  // --- Push Notifications ---
  async registerPushToken(params: {
    expoPushToken: string;
    platform: 'ios' | 'android' | 'unknown';
    deviceName?: string;
  }): Promise<void> {
    await apiRequest('/api/mobile/push-token', {
      method: 'POST',
      body: params,
    });
  },

  async unregisterPushToken(expoPushToken?: string): Promise<void> {
    await apiRequest('/api/mobile/push-token', {
      method: 'DELETE',
      body: { expoPushToken: expoPushToken || '' },
    });
  },
};
