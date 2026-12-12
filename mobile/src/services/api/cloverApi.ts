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

function stripHtmlPreservingLines(raw?: string | null): string {
  if (!raw) return '';
  return String(raw)
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:p|div|li|tr|h[1-6]|blockquote)>/gi, '\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\r\n/g, '\n')
    .replace(/\s*\bStyle\s*Config\s*:[\s\S]*$/i, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function isOutboundSender(
  lastContactBy?: string | null,
  companyName?: string | null,
  message?: string | null
): boolean {
  if (message && /^\s*\[Email Sent(?:\s+by\s+AI)?\]/i.test(message)) {
    return true;
  }
  const who = (lastContactBy || '').trim().toLowerCase();
  if (!who) return false;
  if (
    who === 'me' ||
    who === 'studio' ||
    who === 'admin' ||
    who === 'system' ||
    who.includes('vendor') ||
    who.includes('(ai)') ||
    who.includes('you') ||
    who.includes('note') ||
    who.includes('automation')
  ) {
    return true;
  }
  if (companyName && who === companyName.trim().toLowerCase()) {
    return true;
  }
  return false;
}

export function formatOutboundSender(
  lastContactBy?: string | null,
  companyName?: string | null
): string {
  const studioLabel = (companyName || '').trim() || 'Me';
  const raw = (lastContactBy || '').trim();
  const lower = raw.toLowerCase();
  if (
    !raw ||
    lower === 'me' ||
    lower === 'studio' ||
    lower === 'admin' ||
    lower.includes('vendor')
  ) {
    return studioLabel;
  }
  return raw;
}

export interface ParsedMobileMessage {
  isEmail: boolean;
  isAutoReply: boolean;
  channelLabel: string;
  subject?: string;
  body: string;
}

/**
 * Parses a full conversation message WITHOUT truncating its body.
 * Strips raw `[Email]` / `[Email Sent]` brackets and separates subject from body cleanly.
 */
export function parseFullThreadMessage(raw?: string | null): ParsedMobileMessage {
  const cleaned = stripHtmlPreservingLines(raw);
  const hasEmailTag = /^\[Email(?:\s+Sent(?:\s+by\s+AI)?)?\]/i.test(cleaned);
  const isAi = /^\[Email Sent by AI\]/i.test(cleaned);
  const withoutTag = cleaned
    .replace(/^\[Email(?:\s+Sent(?:\s+by\s+AI)?)?\]\s*/i, '')
    .trim();

  let subject: string | undefined;
  let body = withoutTag;

  const explicitSubj = withoutTag.match(/^Subject:\s*([^\n]+)\n+([\s\S]*)$/i);
  if (explicitSubj) {
    subject = explicitSubj[1].trim();
    body = explicitSubj[2].trim();
  } else {
    const inlineGreetingRe =
      /^(.{4,140}?)\s+((?:Hi|Hello|Hey|Dear|Good\s+(?:morning|afternoon|evening))\s+[A-Z][a-zA-Z0-9' -]{0,30}[,!]|\bThank you for reaching out\b)([\s\S]*)$/;
    const firstBreak = withoutTag.indexOf('\n');
    if (firstBreak > 0) {
      const firstLine = withoutTag.slice(0, firstBreak).trim();
      const rest = withoutTag.slice(firstBreak + 1).trim();
      const inlineMatch = firstLine.match(inlineGreetingRe);
      if (inlineMatch) {
        subject = inlineMatch[1].replace(/^Subject:\s*/i, '').trim();
        const firstPara = `${inlineMatch[2]}${inlineMatch[3]}`.trim();
        body = rest ? `${firstPara}\n\n${rest}` : firstPara;
      } else if (hasEmailTag && firstLine.length <= 160 && rest.length > 0) {
        subject = firstLine.replace(/^Subject:\s*/i, '').trim();
        body = rest;
      }
    } else if (hasEmailTag) {
      const singleLineSubj = withoutTag.match(/^Subject:\s*([^\n]+?)\s+([a-z][\s\S]*)$/i);
      const inlineMatch = withoutTag.match(inlineGreetingRe);
      if (inlineMatch) {
        subject = inlineMatch[1].replace(/^Subject:\s*/i, '').trim();
        body = `${inlineMatch[2]}${inlineMatch[3]}`.trim();
      } else if (singleLineSubj) {
        subject = singleLineSubj[1].trim();
        body = singleLineSubj[2].trim();
      }
    }
  }

  const isAutoReply =
    /we['’]?ve received your submission|auto[- ]?reply|submission received|thank you for reaching out/i.test(
      `${subject || ''} ${body}`
    );

  return {
    isEmail: hasEmailTag || Boolean(subject),
    isAutoReply,
    channelLabel: isAutoReply ? 'Auto-Reply' : isAi ? 'AI Email' : 'Email',
    subject,
    body: body || withoutTag || '(Empty message)',
  };
}

/**
 * Strips raw HTML tags/entities and formats form-submission blobs into clean 1-line previews
 * for Inbox thread list rows ONLY (never used inside full conversation bubbles).
 */
export function formatMessagePreview(raw?: string | null): string {
  if (!raw) return 'No messages yet.';
  const cleaned = stripHtmlPreservingLines(raw)
    .replace(/^\[Email(?:\s+Sent(?:\s+by\s+AI)?)?\]\s*/i, '')
    .replace(/^Subject:\s*/i, '')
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
    contactId?: number;
    toEmail?: string;
    subject?: string;
    message: string;
    studioName?: string;
    sendEmail?: boolean;
  }): Promise<void> {
    const senderLabel = (params.studioName || '').trim() || 'Me';
    const subjectLine = params.subject || 'Following up from your photography studio';

    if (params.sendEmail && params.contactId && params.toEmail) {
      await apiRequest('/api/send-email', {
        method: 'POST',
        body: {
          contactId: params.contactId,
          subject: subjectLine,
          body: params.message,
        },
      });
    }

    await apiRequest('/api/communications', {
      method: 'POST',
      body: {
        inquiryId: params.inquiryId,
        contactDate: new Date().toISOString(),
        contactBy: senderLabel,
        message: params.sendEmail
          ? `[Email Sent]\nSubject: ${subjectLine}\n\n${params.message}`
          : params.message,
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
