import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/utils/supabase/server';
import twilio from 'twilio';
import { checkRateLimit } from '@/lib/rate-limit';

const sendSmsSchema = z.object({
  contactId: z.union([z.number().int().positive(), z.string().regex(/^\d+$/)]).optional().nullable(),
  inquiryId: z.union([z.number().int().positive(), z.string().regex(/^\d+$/)]),
  to: z.string().max(40).optional().nullable(),
  body: z.string().trim().min(1).max(1600),
});

function normalizeE164(raw: string): string {
  const trimmed = String(raw || '').trim();
  if (trimmed.startsWith('+')) {
    return '+' + trimmed.slice(1).replace(/\D/g, '');
  }
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith('1')) return `+${digits}`;
  return digits ? `+${digits}` : '';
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

    const rl = await checkRateLimit(req, {
      key: `sms-send:${user.id}`,
      limit: 40,
      windowSeconds: 600,
    });
    if (!rl.allowed) {
      return NextResponse.json(
        { success: false, error: 'Too many SMS messages sent recently. Please try again shortly.' },
        { status: 429 }
      );
    }

    const rawBody = await req.json().catch(() => null);
    const parsed = sendSmsSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid SMS request payload.' },
        { status: 400 }
      );
    }
    const { contactId, inquiryId, to, body: cleanBody } = parsed.data;

    const [{ data: config }, contactRes] = await Promise.all([
      supabase
        .from('AppConfig')
        .select('Company_Name, Twilio_Account_SID, Twilio_Auth_Token, Twilio_Phone_Number')
        .eq('user_id', user.id)
        .single(),
      contactId
        ? supabase
            .from('Contacts')
            .select('Phone, Name')
            .eq('Contact_ID', contactId)
            .eq('user_id', user.id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

    if (
      !config?.Twilio_Account_SID ||
      !config?.Twilio_Auth_Token ||
      !config?.Twilio_Phone_Number
    ) {
      return NextResponse.json(
        {
          success: false,
          error: 'Twilio SMS is not configured yet. Add your Twilio SID, Auth Token, and Phone Number in Settings.',
        },
        { status: 400 }
      );
    }

    const recipientRaw = to || contactRes.data?.Phone || '';
    const recipientPhone = normalizeE164(recipientRaw);
    if (!recipientPhone || recipientPhone.length < 8) {
      return NextResponse.json(
        { success: false, error: 'Contact does not have a valid phone number.' },
        { status: 400 }
      );
    }

    const client = twilio(config.Twilio_Account_SID, config.Twilio_Auth_Token);
    const smsResult = await client.messages.create({
      from: config.Twilio_Phone_Number,
      to: recipientPhone,
      body: cleanBody,
    });

    const nowIso = new Date().toISOString();
    const { data: commRow, error: commErr } = await supabase
      .from('Communications')
      .insert({
        user_id: user.id,
        Inquiry_ID: inquiryId,
        Last_Contact_Date: nowIso,
        Last_Contact_By: config.Company_Name || 'Me',
        Message: `[SMS] ${cleanBody}`,
        Proposal_Link: '',
      })
      .select('Comm_ID')
      .single();

    if (commErr) {
      console.error('Failed to log outbound SMS to Communications:', commErr);
    }

    return NextResponse.json({
      success: true,
      sid: smsResult.sid,
      commId: commRow?.Comm_ID || null,
    });
  } catch (err: any) {
    console.error('SMS send error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to send SMS' },
      { status: 500 }
    );
  }
}
