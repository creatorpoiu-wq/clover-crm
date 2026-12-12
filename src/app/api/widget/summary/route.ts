export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { authenticateWidgetRequest, getWidgetServiceClient } from '@/lib/widget-auth';
import { isStudioSender } from '@/lib/gmail-filter';
import {
  isFormSubmissionMessage,
  parseFormSubmission,
  stripHtmlAndEntities,
} from '@/lib/hub-utils';

export interface WidgetCalendarItem {
  id: string;
  title: string;
  startAt: string;
  endAt: string | null;
  clientName: string | null;
  location: string | null;
  kind: 'shoot' | 'meeting' | 'session';
  deepLink: string;
}

export interface WidgetNotificationItem {
  id: string;
  title: string;
  message: string;
  type: 'email' | 'form' | 'contract' | 'proposal' | 'payment' | 'overdue' | 'booking' | 'alert';
  createdAt: string;
  deepLink: string;
}

export interface WidgetPendingInquiryItem {
  id: string;
  inquiryId: number;
  clientName: string;
  inquiryType: string;
  eventDate: string | null;
  status: string;
  createdAt: string;
  deepLink: string;
}

function toSafeIso(val?: string | null): string {
  if (!val) return new Date().toISOString();
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

function toStartSortMs(val: string): number {
  if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
    const [y, m, d] = val.split('-').map(Number);
    return Date.UTC(y, m - 1, d, 12, 0, 0);
  }
  const ms = new Date(val).getTime();
  return Number.isNaN(ms) ? Number.MAX_SAFE_INTEGER : ms;
}

function extractLocationFromQuestionnaire(qData: any): string | null {
  if (!qData || typeof qData !== 'object') return null;
  for (const [k, v] of Object.entries(qData)) {
    if (k.startsWith('_')) continue;
    if (/venue|location|address/i.test(k) && typeof v === 'string' && v.trim()) {
      return v.trim().slice(0, 80);
    }
  }
  return null;
}

export async function GET(req: NextRequest) {
  try {
    const auth = await authenticateWidgetRequest(req);
    if (!auth) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: invalid or missing Clover widget token.' },
        {
          status: 401,
          headers: { 'Cache-Control': 'no-store' },
        }
      );
    }

    const userId = auth.userId;
    const supabase = getWidgetServiceClient();
    const now = new Date();
    const todayYmd = now.toISOString().split('T')[0];
    const nowIso = now.toISOString();
    const since14dIso = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000).toISOString();
    const since14dYmd = since14dIso.split('T')[0];

    const [
      configRes,
      inquiriesRes,
      meetingsRes,
      bookingsRes,
      dbNotifsRes,
      commsRes,
      contractsRes,
      invoicesRes,
    ] = await Promise.all([
      supabase
        .from('AppConfig')
        .select('Company_Name, Email_Settings')
        .eq('user_id', userId)
        .single(),
      supabase
        .from('Inquiries')
        .select(`
          Inquiry_ID, Contact_ID, Service_Type, Event_Date, Pipeline_Stage, Questionnaire_Data,
          Contacts!inner ( Name )
        `)
        .eq('user_id', userId)
        .order('Inquiry_ID', { ascending: false })
        .limit(80),
      supabase
        .from('Meetings')
        .select('Meeting_ID, Title, Start_Time, End_Time, Location, Contacts(Name)')
        .eq('user_id', userId)
        .gte('Start_Time', nowIso)
        .order('Start_Time', { ascending: true })
        .limit(12),
      supabase
        .from('Session_Bookings')
        .select('Booking_ID, Booked_Date, Client_Name, Created_At, Sessions(Session_Type)')
        .eq('user_id', userId)
        .order('Created_At', { ascending: false })
        .limit(20),
      supabase
        .from('Notifications')
        .select('*')
        .eq('user_id', userId)
        .eq('Is_Read', false)
        .order('Notification_ID', { ascending: false })
        .limit(12),
      supabase
        .from('Communications')
        .select(`
          Comm_ID, Inquiry_ID, Last_Contact_By, Last_Contact_Date, Message,
          Inquiries ( Inquiry_ID, Service_Type, Contacts ( Name ) )
        `)
        .eq('user_id', userId)
        .gte('Last_Contact_Date', since14dIso)
        .order('Last_Contact_Date', { ascending: false })
        .limit(35),
      supabase
        .from('Contracts')
        .select('Contract_ID, Contract_Title, Status, Signed_Date, Type')
        .eq('user_id', userId)
        .in('Status', ['Signed', 'Accepted'])
        .gte('Signed_Date', since14dIso)
        .order('Signed_Date', { ascending: false })
        .limit(8),
      supabase
        .from('Invoices')
        .select(`
          Invoice_ID, Status, Total_Amount, Issue_Date, Due_Date,
          Inquiries ( Service_Type, Contacts ( Name ) )
        `)
        .eq('user_id', userId)
        .in('Status', ['Paid', 'Deposit Paid', 'Partial Paid', 'Overdue'])
        .order('Invoice_ID', { ascending: false })
        .limit(12),
    ]);

    const studioName = configRes.data?.Company_Name || 'Clover Studio';
    let dismissedSet = new Set<string>();
    try {
      const parsed = JSON.parse(configRes.data?.Email_Settings || '{}');
      if (Array.isArray(parsed?._dismissed_notifications)) {
        dismissedSet = new Set(parsed._dismissed_notifications.map(String));
      }
    } catch {
      // ignore invalid JSON
    }

    // Track latest communication per inquiry for pending inquiry recency & needs-reply signal
    const latestCommByInquiry = new Map<number, { date: string; by: string; isClient: boolean }>();
    if (!commsRes.error && Array.isArray(commsRes.data)) {
      for (const c of commsRes.data as any[]) {
        const inqId = Number(c.Inquiry_ID);
        if (!inqId || latestCommByInquiry.has(inqId)) continue;
        latestCommByInquiry.set(inqId, {
          date: toSafeIso(c.Last_Contact_Date),
          by: String(c.Last_Contact_By || ''),
          isClient: !isStudioSender(c.Last_Contact_By, studioName),
        });
      }
    }

    // ── 1. CALENDAR (Upcoming shoots, meetings, session bookings) ────────────
    const calendarItems: WidgetCalendarItem[] = [];

    if (!inquiriesRes.error && Array.isArray(inquiriesRes.data)) {
      for (const inq of inquiriesRes.data as any[]) {
        const stage = String(inq.Pipeline_Stage || '');
        if (/lost|archived/i.test(stage)) continue;
        const evDate = inq.Event_Date ? String(inq.Event_Date).slice(0, 10) : '';
        if (!evDate || evDate < todayYmd) continue;

        const contactObj = Array.isArray(inq.Contacts) ? inq.Contacts[0] : inq.Contacts;
        const clientName = contactObj?.Name || 'Client';
        const service = inq.Service_Type || 'Shoot';

        calendarItems.push({
          id: `shoot-${inq.Inquiry_ID}`,
          title: `${clientName} — ${service}`,
          startAt: evDate,
          endAt: null,
          clientName,
          location: extractLocationFromQuestionnaire(inq.Questionnaire_Data),
          kind: 'shoot',
          deepLink: '/dashboard/calendar',
        });
      }
    }

    if (!meetingsRes.error && Array.isArray(meetingsRes.data)) {
      for (const m of meetingsRes.data as any[]) {
        if (!m.Start_Time) continue;
        const contactObj = Array.isArray(m.Contacts) ? m.Contacts[0] : m.Contacts;
        calendarItems.push({
          id: `meeting-${m.Meeting_ID}`,
          title: m.Title || 'Consultation Call',
          startAt: toSafeIso(m.Start_Time),
          endAt: m.End_Time ? toSafeIso(m.End_Time) : null,
          clientName: contactObj?.Name || null,
          location: m.Location || null,
          kind: 'meeting',
          deepLink: '/dashboard/calendar',
        });
      }
    }

    if (!bookingsRes.error && Array.isArray(bookingsRes.data)) {
      for (const b of bookingsRes.data as any[]) {
        const bookedDate = b.Booked_Date ? String(b.Booked_Date).slice(0, 10) : '';
        if (!bookedDate || bookedDate < todayYmd) continue;
        const sessionObj = Array.isArray(b.Sessions) ? b.Sessions[0] : b.Sessions;
        const sessionType = sessionObj?.Session_Type || 'Session';
        calendarItems.push({
          id: `session-${b.Booking_ID}`,
          title: `${b.Client_Name || 'Client'} — ${sessionType}`,
          startAt: b.Booked_Date,
          endAt: null,
          clientName: b.Client_Name || null,
          location: null,
          kind: 'session',
          deepLink: '/dashboard/calendar',
        });
      }
    }

    calendarItems.sort((a, b) => toStartSortMs(a.startAt) - toStartSortMs(b.startAt));

    // ── 2. NOTIFICATIONS (Actionable unread alerts & recent studio activity) ─
    const notifications: WidgetNotificationItem[] = [];

    if (!dbNotifsRes.error && Array.isArray(dbNotifsRes.data)) {
      for (const row of dbNotifsRes.data as any[]) {
        const id = `db-${row.Notification_ID || row.id}`;
        if (dismissedSet.has(id)) continue;
        const title = String(row.Title || 'Studio Alert');
        const message = stripHtmlAndEntities(String(row.Message || ''), true).slice(0, 110);
        const isOverdue = /overdue/i.test(title);
        const isPayment = /order|print|payment|paid/i.test(title);
        notifications.push({
          id,
          title,
          message: message || 'Open Clover for details',
          type: isOverdue ? 'overdue' : isPayment ? 'payment' : 'alert',
          createdAt: toSafeIso(row.Created_At || row.created_at),
          deepLink: row.Link || '/dashboard',
        });
      }
    }

    if (!commsRes.error && Array.isArray(commsRes.data)) {
      for (const m of commsRes.data as any[]) {
        if (isStudioSender(m.Last_Contact_By, studioName)) continue;
        const id = `comm-${m.Comm_ID}`;
        if (dismissedSet.has(id)) continue;
        const inquiryObj = Array.isArray(m.Inquiries) ? m.Inquiries[0] : m.Inquiries;
        const contactObj = Array.isArray(inquiryObj?.Contacts)
          ? inquiryObj.Contacts[0]
          : inquiryObj?.Contacts;
        const clientName = contactObj?.Name || 'Client';
        const rawMsg = String(m.Message || '');
        const isForm = isFormSubmissionMessage(rawMsg);
        const message = isForm
          ? parseFormSubmission(rawMsg).oneLineSummary || stripHtmlAndEntities(rawMsg, true).slice(0, 90)
          : stripHtmlAndEntities(rawMsg.replace(/^\[Email\]\s*/i, ''), true).slice(0, 100);

        notifications.push({
          id,
          title: isForm ? `Form Inquiry • ${clientName}` : `New Message • ${clientName}`,
          message: message || 'New message received',
          type: isForm ? 'form' : 'email',
          createdAt: toSafeIso(m.Last_Contact_Date),
          deepLink: m.Inquiry_ID ? `/dashboard/hub?inquiryId=${m.Inquiry_ID}` : '/dashboard/hub',
        });
      }
    }

    if (!contractsRes.error && Array.isArray(contractsRes.data)) {
      for (const c of contractsRes.data as any[]) {
        const id = `contract-${c.Contract_ID}`;
        if (dismissedSet.has(id)) continue;
        const isProposal = c.Type === 'Proposal';
        notifications.push({
          id,
          title: isProposal ? 'Proposal Accepted' : 'Contract Signed',
          message: c.Contract_Title || 'Document signed',
          type: isProposal ? 'proposal' : 'contract',
          createdAt: toSafeIso(c.Signed_Date),
          deepLink: '/dashboard',
        });
      }
    }

    if (!invoicesRes.error && Array.isArray(invoicesRes.data)) {
      for (const inv of invoicesRes.data as any[]) {
        const dateRef = inv.Status === 'Overdue' ? inv.Due_Date : inv.Issue_Date || inv.Due_Date;
        if (inv.Status !== 'Overdue' && dateRef && String(dateRef).slice(0, 10) < since14dYmd) continue;
        const id = `invoice-${inv.Invoice_ID}-${String(inv.Status).toLowerCase().replace(/\s+/g, '-')}`;
        if (dismissedSet.has(id)) continue;
        const inquiryObj = Array.isArray(inv.Inquiries) ? inv.Inquiries[0] : inv.Inquiries;
        const contactObj = Array.isArray(inquiryObj?.Contacts)
          ? inquiryObj.Contacts[0]
          : inquiryObj?.Contacts;
        const clientName = contactObj?.Name || `Invoice #${inv.Invoice_ID}`;
        const amt = Number(inv.Total_Amount || 0).toLocaleString('en-US', {
          style: 'currency',
          currency: 'USD',
        });
        const isOverdue = inv.Status === 'Overdue';
        notifications.push({
          id,
          title: isOverdue ? `Overdue • ${clientName}` : `Payment Received • ${clientName}`,
          message: `INV-${String(inv.Invoice_ID).padStart(4, '0')} • ${amt}`,
          type: isOverdue ? 'overdue' : 'payment',
          createdAt: toSafeIso(dateRef),
          deepLink: '/dashboard',
        });
      }
    }

    notifications.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    // ── 3. PENDING INQUIRIES (Open leads / needs follow-up) ──────────────────
    const pendingList: WidgetPendingInquiryItem[] = [];
    const pendingStagePattern = /new|inquiry|lead|consult|proposal|follow/i;

    if (!inquiriesRes.error && Array.isArray(inquiriesRes.data)) {
      for (const inq of inquiriesRes.data as any[]) {
        const stage = String(inq.Pipeline_Stage || 'New Inquiry');
        if (/lost|archived|completed|delivered/i.test(stage)) continue;

        const commInfo = latestCommByInquiry.get(Number(inq.Inquiry_ID));
        const isPendingStage = pendingStagePattern.test(stage);
        const needsReply = Boolean(commInfo?.isClient);

        if (!isPendingStage && !needsReply) continue;

        const contactObj = Array.isArray(inq.Contacts) ? inq.Contacts[0] : inq.Contacts;
        const clientName = contactObj?.Name || 'New Lead';
        const serviceType = inq.Service_Type || 'Photography Inquiry';
        const eventDate = inq.Event_Date ? String(inq.Event_Date).slice(0, 10) : null;

        pendingList.push({
          id: `inq-${inq.Inquiry_ID}`,
          inquiryId: Number(inq.Inquiry_ID),
          clientName,
          inquiryType: serviceType,
          eventDate,
          status: needsReply && !/new/i.test(stage) ? 'Needs Reply' : stage,
          createdAt: commInfo?.date || (eventDate ? toSafeIso(eventDate) : nowIso),
          deepLink: commInfo ? `/dashboard/hub?inquiryId=${inq.Inquiry_ID}` : '/dashboard/pipeline',
        });
      }
    }

    pendingList.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    return NextResponse.json(
      {
        success: true,
        studioName,
        generatedAt: nowIso,
        calendar: {
          upcomingCount: calendarItems.length,
          deepLink: '/dashboard/calendar',
          items: calendarItems.slice(0, 6),
        },
        notifications: {
          unreadCount: notifications.length,
          deepLink: '/dashboard',
          items: notifications.slice(0, 6),
        },
        pendingInquiries: {
          totalCount: pendingList.length,
          deepLink: '/dashboard/pipeline',
          items: pendingList.slice(0, 6),
        },
      },
      {
        status: 200,
        headers: {
          'Cache-Control': 'private, max-age=60, stale-while-revalidate=300',
          Vary: 'Authorization, x-clover-widget-key, Cookie',
        },
      }
    );
  } catch (error: any) {
    console.error('Widget Summary API error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to load widget summary.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
