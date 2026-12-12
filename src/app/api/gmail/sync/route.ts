export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { google } from 'googleapis';
import { createClient } from '@/utils/supabase/server';
import {
  extractAllEmailAddresses,
  extractCleanEmailBody,
  extractEmailAddress,
  extractSenderName,
  isAutomatedOrNoiseEmail,
  looksLikePhotographyLead,
} from '@/lib/gmail-filter';

function getHeader(headers: Array<{ name?: string | null; value?: string | null }> | undefined, name: string): string {
  if (!headers) return '';
  const match = headers.find((h) => (h.name || '').toLowerCase() === name.toLowerCase());
  return match?.value || '';
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { data: config } = await supabase
      .from('AppConfig')
      .select('Google_Refresh_Token, Email_User, Company_Name')
      .eq('user_id', user.id)
      .single();

    if (!config || !config.Google_Refresh_Token) {
      return NextResponse.json({ success: false, error: 'Google Account not connected' });
    }

    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    if (!clientId || !clientSecret) {
      return NextResponse.json({ success: false, error: 'Google OAuth not configured on server' });
    }

    const oAuth2Client = new google.auth.OAuth2(clientId, clientSecret);
    oAuth2Client.setCredentials({ refresh_token: config.Google_Refresh_Token });
    const gmail = google.gmail({ version: 'v1', auth: oAuth2Client });

    // Determine the authenticated Gmail account's own email address
    let studioEmail = (config.Email_User || user.email || '').trim().toLowerCase();
    try {
      const profile = await gmail.users.getProfile({ userId: 'me' });
      if (profile.data.emailAddress) {
        studioEmail = profile.data.emailAddress.trim().toLowerCase();
      }
    } catch {
      // Fallback to AppConfig.Email_User / user.email
    }

    // 1. Load ONLY this studio user's Contacts, Inquiries, and recent Communications (strict tenant isolation!)
    const [{ data: contacts }, { data: inquiries }, { data: recentComms }] = await Promise.all([
      supabase
        .from('Contacts')
        .select('Contact_ID, Name, Email, Status')
        .eq('user_id', user.id)
        .not('Email', 'is', null)
        .neq('Email', ''),
      supabase
        .from('Inquiries')
        .select('Inquiry_ID, Contact_ID, Pipeline_Stage, Service_Type')
        .eq('user_id', user.id)
        .order('Inquiry_ID', { ascending: false }),
      supabase
        .from('Communications')
        .select('Comm_ID, Inquiry_ID, Last_Contact_Date, Last_Contact_By, Message')
        .eq('user_id', user.id)
        .gte('Last_Contact_Date', new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString())
        .limit(500),
    ]);

    // Map lowercase email -> Contact and preferred Inquiry_ID (most recent non-archived inquiry)
    const contactByEmail = new Map<string, { Contact_ID: number; Name: string; Email: string }>();
    (contacts || []).forEach((c: any) => {
      const em = String(c.Email || '').trim().toLowerCase();
      if (em && em !== studioEmail) {
        contactByEmail.set(em, c);
      }
    });

    const inquiryByContactId = new Map<number, number>();
    (inquiries || []).forEach((inq: any) => {
      const cid = Number(inq.Contact_ID);
      if (!cid) return;
      const isArchived = String(inq.Pipeline_Stage || '').toLowerCase().includes('lost');
      if (!inquiryByContactId.has(cid)) {
        if (!isArchived) inquiryByContactId.set(cid, Number(inq.Inquiry_ID));
      }
    });
    // Fallback for contacts whose only inquiries are archived
    (inquiries || []).forEach((inq: any) => {
      const cid = Number(inq.Contact_ID);
      if (cid && !inquiryByContactId.has(cid)) {
        inquiryByContactId.set(cid, Number(inq.Inquiry_ID));
      }
    });

    // Build fast in-memory deduplication set (by exact timestamp+inquiry AND by subject+snippet fingerprint)
    const existingKeys = new Set<string>();
    (recentComms || []).forEach((c: any) => {
      const ts = c.Last_Contact_Date ? new Date(c.Last_Contact_Date).getTime() : 0;
      const roundedMin = Math.floor(ts / 60000);
      existingKeys.add(`ts:${c.Inquiry_ID}:${c.Last_Contact_By}:${roundedMin}`);
      const firstLine = String(c.Message || '').split('\n')[0].trim().toLowerCase();
      const bodyStub = String(c.Message || '').slice(0, 140).trim().toLowerCase();
      existingKeys.add(`fp:${c.Inquiry_ID}:${firstLine}:${bodyStub}`);
      // Check Gmail ID marker if present
      const gmMatch = /\[gid:([^\]]+)\]/.exec(String(c.Message || ''));
      if (gmMatch?.[1]) existingKeys.add(`gid:${gmMatch[1]}`);
    });

    const isAlreadySynced = (
      gmailId: string,
      inquiryId: number,
      senderTag: string,
      isoDate: string,
      messageText: string
    ) => {
      if (existingKeys.has(`gid:${gmailId}`)) return true;
      const roundedMin = Math.floor(new Date(isoDate).getTime() / 60000);
      if (existingKeys.has(`ts:${inquiryId}:${senderTag}:${roundedMin}`)) return true;
      const firstLine = messageText.split('\n')[0].trim().toLowerCase();
      const bodyStub = messageText.slice(0, 140).trim().toLowerCase();
      if (existingKeys.has(`fp:${inquiryId}:${firstLine}:${bodyStub}`)) return true;
      return false;
    };

    const markSynced = (
      gmailId: string,
      inquiryId: number,
      senderTag: string,
      isoDate: string,
      messageText: string
    ) => {
      existingKeys.add(`gid:${gmailId}`);
      const roundedMin = Math.floor(new Date(isoDate).getTime() / 60000);
      existingKeys.add(`ts:${inquiryId}:${senderTag}:${roundedMin}`);
      const firstLine = messageText.split('\n')[0].trim().toLowerCase();
      const bodyStub = messageText.slice(0, 140).trim().toLowerCase();
      existingKeys.add(`fp:${inquiryId}:${firstLine}:${bodyStub}`);
    };

    // 2. Two clean, filtered Gmail queries instead of N+1 per-inquiry queries
    const [inboxListRes, sentListRes] = await Promise.all([
      gmail.users.messages.list({
        userId: 'me',
        q: 'in:inbox -in:chats -category:promotions -category:social -category:updates -category:forums -in:spam -in:trash newer_than:14d',
        maxResults: 35,
      }),
      gmail.users.messages.list({
        userId: 'me',
        q: 'in:sent -in:chats newer_than:14d',
        maxResults: 20,
      }),
    ]);

    const messageRefs = new Map<string, { id: string; source: 'inbox' | 'sent' }>();
    for (const m of inboxListRes.data.messages || []) {
      if (m.id) messageRefs.set(m.id, { id: m.id, source: 'inbox' });
    }
    for (const m of sentListRes.data.messages || []) {
      if (m.id && !messageRefs.has(m.id)) {
        messageRefs.set(m.id, { id: m.id, source: 'sent' });
      }
    }

    let syncedCount = 0;
    let inboundCount = 0;
    let sentCount = 0;
    let filteredNoiseCount = 0;
    let newLeadsCreated = 0;
    const newlyInboundInquiryIds = new Set<number>();

    const refsArray = Array.from(messageRefs.values());

    // Fetch full message payloads in controlled batches of 6
    const BATCH_SIZE = 6;
    const detailedMessages: Array<{ ref: { id: string; source: 'inbox' | 'sent' }; data: any }> = [];

    for (let i = 0; i < refsArray.length; i += BATCH_SIZE) {
      const slice = refsArray.slice(i, i + BATCH_SIZE);
      const fetched = await Promise.all(
        slice.map(async (ref) => {
          try {
            const detail = await gmail.users.messages.get({
              userId: 'me',
              id: ref.id,
              format: 'full',
            });
            return { ref, data: detail.data };
          } catch {
            return null;
          }
        })
      );
      fetched.forEach((item) => {
        if (item) detailedMessages.push(item);
      });
    }

    // Sort chronologically oldest -> newest so threads build in natural order
    detailedMessages.sort((a, b) => Number(a.data.internalDate || 0) - Number(b.data.internalDate || 0));

    for (const { ref, data } of detailedMessages) {
      const headers = data.payload?.headers || [];
      const fromHeader = getHeader(headers, 'From');
      const toHeader = getHeader(headers, 'To');
      const subjectHeader = getHeader(headers, 'Subject') || 'No Subject';
      const dateHeader = getHeader(headers, 'Date');
      const listUnsubscribe = getHeader(headers, 'List-Unsubscribe');
      const autoSubmitted = getHeader(headers, 'Auto-Submitted');
      const precedence = getHeader(headers, 'Precedence');
      const xAutoResponseSuppress = getHeader(headers, 'X-Auto-Response-Suppress');
      const labelIds: string[] = data.labelIds || [];

      const fromEmail = extractEmailAddress(fromHeader);
      const isFromStudio = Boolean(studioEmail && fromEmail === studioEmail);

      const isoDate = dateHeader
        ? new Date(dateHeader).toISOString()
        : data.internalDate
          ? new Date(Number(data.internalDate)).toISOString()
          : new Date().toISOString();

      if (Number.isNaN(new Date(isoDate).getTime())) continue;

      const cleanBody = extractCleanEmailBody(data.payload, data.snippet);
      if (!cleanBody) continue;

      // ── OUTBOUND SENT EMAIL TO A KNOWN CLIENT ──────────────────────────────
      if (isFromStudio || ref.source === 'sent') {
        const recipients = extractAllEmailAddresses(toHeader).filter((em) => em !== studioEmail);
        const matchedContact = recipients
          .map((em) => contactByEmail.get(em))
          .find((c): c is { Contact_ID: number; Name: string; Email: string } => Boolean(c));

        if (!matchedContact) continue;

        let targetInquiryId = inquiryByContactId.get(matchedContact.Contact_ID);
        if (!targetInquiryId) {
          const { data: createdInq } = await supabase
            .from('Inquiries')
            .insert({
              user_id: user.id,
              Contact_ID: matchedContact.Contact_ID,
              Service_Type: 'General Inquiry',
              Pipeline_Stage: 'New Inquiry',
            })
            .select('Inquiry_ID')
            .single();
          if (createdInq?.Inquiry_ID) {
            targetInquiryId = Number(createdInq.Inquiry_ID);
            inquiryByContactId.set(matchedContact.Contact_ID, targetInquiryId);
          }
        }
        if (!targetInquiryId) continue;

        const messageText = `[Email] ${subjectHeader}\n${cleanBody}`;
        if (isAlreadySynced(ref.id, targetInquiryId, 'Me', isoDate, messageText)) continue;

        const { error: insErr } = await supabase.from('Communications').insert({
          user_id: user.id,
          Inquiry_ID: targetInquiryId,
          Last_Contact_Date: isoDate,
          Last_Contact_By: 'Me',
          Message: messageText,
          Proposal_Link: '',
        });

        if (!insErr) {
          markSynced(ref.id, targetInquiryId, 'Me', isoDate, messageText);
          syncedCount++;
          sentCount++;
        }
        continue;
      }

      // ── INBOUND EMAIL FILTERING ────────────────────────────────────────────
      if (
        isAutomatedOrNoiseEmail({
          from: fromHeader,
          to: toHeader,
          subject: subjectHeader,
          listUnsubscribe,
          autoSubmitted,
          precedence,
          xAutoResponseSuppress,
          labelIds,
          studioEmail,
        })
      ) {
        filteredNoiseCount++;
        continue;
      }

      let matchedContact = contactByEmail.get(fromEmail);

      // If sender isn't a known CRM Contact yet, ONLY pull them if the email clearly looks like a photography/booking inquiry!
      if (!matchedContact) {
        if (!looksLikePhotographyLead(subjectHeader, cleanBody)) {
          filteredNoiseCount++;
          continue;
        }

        const senderName = extractSenderName(fromHeader) || fromEmail.split('@')[0];
        const { data: newContact } = await supabase
          .from('Contacts')
          .insert({
            user_id: user.id,
            Name: senderName,
            Email: fromEmail,
            Status: 'Lead',
            Lead_Source: 'Gmail Inquiry',
          })
          .select('Contact_ID, Name, Email')
          .single();

        if (!newContact) continue;
        matchedContact = newContact;
        contactByEmail.set(fromEmail, newContact);
        newLeadsCreated++;
      }

      // Find or create the single active inquiry for this contact (never duplicate across multiple inquiries!)
      let targetInquiryId = inquiryByContactId.get(matchedContact.Contact_ID);
      if (!targetInquiryId) {
        const inferredService = /wedding/i.test(`${subjectHeader} ${cleanBody}`)
          ? 'Weddings'
          : /engagement|couple/i.test(`${subjectHeader} ${cleanBody}`)
            ? 'Engagement / Couples'
            : /portrait|family|maternity|headshot/i.test(`${subjectHeader} ${cleanBody}`)
              ? 'Portraits'
              : 'Photography Inquiry';

        const { data: createdInq } = await supabase
          .from('Inquiries')
          .insert({
            user_id: user.id,
            Contact_ID: matchedContact.Contact_ID,
            Service_Type: inferredService,
            Pipeline_Stage: 'New Inquiry',
          })
          .select('Inquiry_ID')
          .single();

        if (createdInq?.Inquiry_ID) {
          targetInquiryId = Number(createdInq.Inquiry_ID);
          inquiryByContactId.set(matchedContact.Contact_ID, targetInquiryId);
        }
      }

      if (!targetInquiryId) continue;

      const messageText = `[Email] ${subjectHeader}\n${cleanBody}`;
      if (isAlreadySynced(ref.id, targetInquiryId, 'Client', isoDate, messageText)) continue;

      const { error: insErr } = await supabase.from('Communications').insert({
        user_id: user.id,
        Inquiry_ID: targetInquiryId,
        Last_Contact_Date: isoDate,
        Last_Contact_By: 'Client',
        Message: messageText,
        Proposal_Link: '',
      });

      if (!insErr) {
        markSynced(ref.id, targetInquiryId, 'Client', isoDate, messageText);
        syncedCount++;
        inboundCount++;
        newlyInboundInquiryIds.add(targetInquiryId);
      }
    }

    // Trigger AI drafts for up to 3 newly synced inbound client threads (forwarding session cookies so auth succeeds!)
    const cookieHeader = req.headers.get('cookie') || '';
    const origin = new URL(req.url).origin;
    if (cookieHeader && newlyInboundInquiryIds.size > 0) {
      const toDraft = Array.from(newlyInboundInquiryIds).slice(0, 3);
      for (const inquiryId of toDraft) {
        fetch(`${origin}/api/ai-draft`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            cookie: cookieHeader,
          },
          body: JSON.stringify({ inquiryId }),
        }).catch(() => {});
      }
    }

    return NextResponse.json({
      success: true,
      count: syncedCount,
      inboundCount,
      sentCount,
      filteredNoiseCount,
      newLeadsCreated,
    });
  } catch (error: any) {
    console.error('Gmail Sync API Error:', error);
    return NextResponse.json(
      { success: false, error: error?.message || String(error) || 'Internal Server Error during sync' },
      { status: 500 }
    );
  }
}
