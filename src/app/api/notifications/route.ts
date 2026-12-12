export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import { isStudioSender } from '@/lib/gmail-filter';
import {
  isFormSubmissionMessage,
  parseFormSubmission,
  stripHtmlAndEntities,
} from '@/lib/hub-utils';

export interface StudioNotificationItem {
  id: string;
  dbId?: number;
  type: 'email' | 'form' | 'contract' | 'proposal' | 'payment' | 'overdue' | 'booking' | 'alert';
  category: 'messages' | 'bookings' | 'alerts';
  title: string;
  subtitle: string;
  time: string;
  href: string;
  icon: 'mail' | 'form' | 'check' | 'dollar' | 'calendar' | 'bell' | 'alert';
}

function safeTimestamp(val?: string | null): string {
  if (!val) return new Date(0).toISOString();
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? new Date(0).toISOString() : d.toISOString();
}

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const sinceDate = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
    const sinceIso = sinceDate.toISOString();
    const sinceYmd = sinceIso.split('T')[0];

    const [
      configRes,
      dbNotifsRes,
      commsRes,
      contractsRes,
      invoicesRes,
      bookingsRes,
    ] = await Promise.all([
      supabase
        .from('AppConfig')
        .select('Company_Name, Email_Settings')
        .eq('user_id', user.id)
        .single(),
      supabase
        .from('Notifications')
        .select('*')
        .eq('user_id', user.id)
        .eq('Is_Read', false)
        .order('Notification_ID', { ascending: false })
        .limit(20),
      supabase
        .from('Communications')
        .select(`
          Comm_ID, Last_Contact_By, Last_Contact_Date, Message, Inquiry_ID,
          Inquiries ( Inquiry_ID, Service_Type, Contact_ID, Contacts ( Name ) )
        `)
        .eq('user_id', user.id)
        .gte('Last_Contact_Date', sinceIso)
        .order('Last_Contact_Date', { ascending: false })
        .limit(35),
      supabase
        .from('Contracts')
        .select('Contract_ID, Contract_Title, Status, Signed_Date, Type, Inquiry_ID')
        .eq('user_id', user.id)
        .in('Status', ['Signed', 'Accepted'])
        .gte('Signed_Date', sinceIso)
        .order('Signed_Date', { ascending: false })
        .limit(12),
      supabase
        .from('Invoices')
        .select(`
          Invoice_ID, Inquiry_ID, Status, Total_Amount, Issue_Date, Due_Date,
          Inquiries ( Service_Type, Contacts ( Name ) )
        `)
        .eq('user_id', user.id)
        .in('Status', ['Paid', 'Deposit Paid', 'Partial Paid', 'Overdue'])
        .order('Invoice_ID', { ascending: false })
        .limit(20),
      supabase
        .from('Session_Bookings')
        .select('Booking_ID, Client_Name, Created_At, Sessions(Session_Type)')
        .eq('user_id', user.id)
        .gte('Created_At', sinceIso)
        .order('Created_At', { ascending: false })
        .limit(12),
    ]);

    const companyName = configRes.data?.Company_Name || '';
    let dismissedSet = new Set<string>();
    try {
      const parsed = JSON.parse(configRes.data?.Email_Settings || '{}');
      if (Array.isArray(parsed?._dismissed_notifications)) {
        dismissedSet = new Set(parsed._dismissed_notifications.map(String));
      }
    } catch {
      // ignore invalid JSON
    }

    const notifications: StudioNotificationItem[] = [];

    // 1. Direct DB Notifications (Print Store orders, Overdue invoice alerts, Portal timeline updates, Automation alerts)
    if (!dbNotifsRes.error && Array.isArray(dbNotifsRes.data)) {
      for (const row of dbNotifsRes.data as any[]) {
        const dbId = Number(row.Notification_ID || row.id);
        const id = `db-${dbId}`;
        if (dismissedSet.has(id)) continue;
        const title = String(row.Title || 'Studio Alert');
        const msg = stripHtmlAndEntities(String(row.Message || ''), true).slice(0, 120);
        const isOverdue = /overdue/i.test(title);
        const isOrder = /order|print|payment|paid/i.test(title);
        notifications.push({
          id,
          dbId,
          type: isOverdue ? 'overdue' : isOrder ? 'payment' : 'alert',
          category: isOverdue || isOrder ? 'bookings' : 'alerts',
          title,
          subtitle: msg || 'Tap to view details',
          time: safeTimestamp(row.Created_At || row.created_at || new Date().toISOString()),
          href: row.Link || '/dashboard',
          icon: isOverdue ? 'alert' : isOrder ? 'dollar' : 'bell',
        });
      }
    }

    // 2. Inbound client emails, client portal replies, and form submissions
    if (!commsRes.error && Array.isArray(commsRes.data)) {
      for (const m of commsRes.data as any[]) {
        if (isStudioSender(m.Last_Contact_By, companyName)) continue;
        const id = `comm-${m.Comm_ID}`;
        if (dismissedSet.has(id)) continue;

        const inquiryObj = Array.isArray(m.Inquiries) ? m.Inquiries[0] : m.Inquiries;
        const contactObj = Array.isArray(inquiryObj?.Contacts)
          ? inquiryObj.Contacts[0]
          : inquiryObj?.Contacts;
        const clientName = contactObj?.Name || (m.Last_Contact_By !== 'Client' ? m.Last_Contact_By : 'Client');

        const rawMsg = String(m.Message || '');
        const isForm = isFormSubmissionMessage(rawMsg);
        const isEmail = rawMsg.startsWith('[Email]');

        let subtitle = '';
        if (isForm) {
          const parsed = parseFormSubmission(rawMsg);
          subtitle = parsed.oneLineSummary || stripHtmlAndEntities(rawMsg, true).slice(0, 90);
        } else {
          const cleaned = stripHtmlAndEntities(rawMsg.replace(/^\[Email\]\s*/i, ''), false);
          const lines = cleaned.split('\n').map((l) => l.trim()).filter(Boolean);
          subtitle = lines.slice(0, 2).join(' — ').slice(0, 110) || 'New message received';
        }

        notifications.push({
          id,
          type: isForm ? 'form' : 'email',
          category: 'messages',
          title: isForm
            ? `New Form Inquiry • ${clientName}`
            : isEmail
              ? `New Email • ${clientName}`
              : `Portal Message • ${clientName}`,
          subtitle,
          time: safeTimestamp(m.Last_Contact_Date),
          href: m.Inquiry_ID ? `/dashboard/hub?inquiryId=${m.Inquiry_ID}` : '/dashboard/hub',
          icon: isForm ? 'form' : 'mail',
        });
      }
    }

    // 3. Recently signed contracts & accepted proposals
    if (!contractsRes.error && Array.isArray(contractsRes.data)) {
      for (const c of contractsRes.data as any[]) {
        const id = `contract-${c.Contract_ID}`;
        if (dismissedSet.has(id)) continue;
        const isProposal = c.Type === 'Proposal';
        notifications.push({
          id,
          type: isProposal ? 'proposal' : 'contract',
          category: 'bookings',
          title: isProposal ? 'Proposal Accepted' : 'Contract Signed',
          subtitle: c.Contract_Title || 'Agreement finalized',
          time: safeTimestamp(c.Signed_Date),
          href: `/dashboard/finance?tab=${isProposal ? 'proposals' : 'contracts'}`,
          icon: 'check',
        });
      }
    }

    // 4. Paid / Deposit Paid & Overdue Invoices (using actual schema columns)
    if (!invoicesRes.error && Array.isArray(invoicesRes.data)) {
      for (const inv of invoicesRes.data as any[]) {
        const dateRef = inv.Status === 'Overdue' ? inv.Due_Date : inv.Issue_Date || inv.Due_Date;
        if (inv.Status !== 'Overdue' && dateRef && String(dateRef).slice(0, 10) < sinceYmd) {
          continue;
        }
        const id = `invoice-${inv.Invoice_ID}-${String(inv.Status).toLowerCase().replace(/\s+/g, '-')}`;
        if (dismissedSet.has(id)) continue;

        const inquiryObj = Array.isArray(inv.Inquiries) ? inv.Inquiries[0] : inv.Inquiries;
        const contactObj = Array.isArray(inquiryObj?.Contacts)
          ? inquiryObj.Contacts[0]
          : inquiryObj?.Contacts;
        const clientName = contactObj?.Name || `Invoice #${inv.Invoice_ID}`;
        const amountStr = Number(inv.Total_Amount || 0).toLocaleString('en-US', {
          style: 'currency',
          currency: 'USD',
        });

        const isOverdue = inv.Status === 'Overdue';
        notifications.push({
          id,
          type: isOverdue ? 'overdue' : 'payment',
          category: 'bookings',
          title: isOverdue
            ? `Invoice Overdue • ${clientName}`
            : inv.Status === 'Deposit Paid' || inv.Status === 'Partial Paid'
              ? `Deposit Received • ${clientName}`
              : `Invoice Paid • ${clientName}`,
          subtitle: `INV-${String(inv.Invoice_ID).padStart(4, '0')} • ${amountStr}${inquiryObj?.Service_Type ? ` (${inquiryObj.Service_Type})` : ''}`,
          time: safeTimestamp(dateRef || new Date().toISOString()),
          href: '/dashboard/finance?tab=invoices',
          icon: isOverdue ? 'alert' : 'dollar',
        });
      }
    }

    // 5. New Session Bookings
    if (!bookingsRes.error && Array.isArray(bookingsRes.data)) {
      for (const b of bookingsRes.data as any[]) {
        const id = `booking-${b.Booking_ID}`;
        if (dismissedSet.has(id)) continue;
        const sessionType = Array.isArray(b.Sessions)
          ? b.Sessions[0]?.Session_Type
          : b.Sessions?.Session_Type;
        notifications.push({
          id,
          type: 'booking',
          category: 'bookings',
          title: 'New Session Booking',
          subtitle: `${b.Client_Name || 'Client'}${sessionType ? ` — ${sessionType}` : ''}`,
          time: safeTimestamp(b.Created_At),
          href: `/dashboard/bookings?bookingId=${b.Booking_ID}`,
          icon: 'calendar',
        });
      }
    }

    notifications.sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime());

    return NextResponse.json({
      success: true,
      notifications: notifications.slice(0, 30),
    });
  } catch (error: any) {
    console.error('Notifications API GET error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const ids: string[] = Array.isArray(body.ids)
      ? body.ids.map(String)
      : body.id
        ? [String(body.id)]
        : [];
    const markAllRead = Boolean(body.markAllRead);

    // 1. Mark DB Notifications read
    const dbIds = ids
      .filter((id) => id.startsWith('db-'))
      .map((id) => Number(id.replace('db-', '')))
      .filter(Number.isFinite);

    if (markAllRead) {
      await supabase
        .from('Notifications')
        .update({ Is_Read: true })
        .eq('user_id', user.id)
        .eq('Is_Read', false);
    } else if (dbIds.length > 0) {
      await supabase
        .from('Notifications')
        .update({ Is_Read: true })
        .eq('user_id', user.id)
        .in('Notification_ID', dbIds);
    }

    // 2. Persist dismissed derived notification IDs in AppConfig.Email_Settings
    const derivedIds = ids.filter((id) => !id.startsWith('db-'));
    if (derivedIds.length > 0) {
      const { data: cfg } = await supabase
        .from('AppConfig')
        .select('Email_Settings')
        .eq('user_id', user.id)
        .single();

      let settingsObj: Record<string, any> = {};
      try {
        settingsObj = JSON.parse(cfg?.Email_Settings || '{}') || {};
      } catch {
        settingsObj = {};
      }

      const prevList: string[] = Array.isArray(settingsObj._dismissed_notifications)
        ? settingsObj._dismissed_notifications.map(String)
        : [];
      const merged = Array.from(new Set([...derivedIds, ...prevList])).slice(0, 200);
      settingsObj._dismissed_notifications = merged;

      await supabase
        .from('AppConfig')
        .update({ Email_Settings: JSON.stringify(settingsObj) })
        .eq('user_id', user.id);
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Notifications API PATCH error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
