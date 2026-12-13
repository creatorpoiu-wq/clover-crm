import { NextRequest, NextResponse } from 'next/server';
import { createClient as createServiceClient } from '@supabase/supabase-js';
import twilio from 'twilio';

function getServiceClient() {
  return createServiceClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}

function last10Digits(phone: string): string {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

const EMPTY_TWIML = '<?xml version="1.0" encoding="UTF-8"?><Response></Response>';

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const params: Record<string, string> = {};
    for (const [k, v] of formData.entries()) {
      params[k] = String(v);
    }

    const fromPhone = params.From || '';
    const toPhone = params.To || '';
    const smsBody = (params.Body || '').trim();

    if (!fromPhone || !smsBody) {
      return new NextResponse(EMPTY_TWIML, {
        status: 200,
        headers: { 'Content-Type': 'text/xml; charset=utf-8' },
      });
    }

    const supabase = getServiceClient();
    const toDigits = last10Digits(toPhone);
    const fromDigits = last10Digits(fromPhone);

    // Resolve studio owner by Twilio_Phone_Number
    const { data: configs } = await supabase
      .from('AppConfig')
      .select('user_id, Twilio_Phone_Number, Twilio_Auth_Token, Company_Name');

    const ownerConfig = (configs || []).find((c: any) => {
      if (!c.Twilio_Phone_Number) return false;
      const cfgDigits = last10Digits(c.Twilio_Phone_Number);
      return cfgDigits && toDigits && cfgDigits === toDigits;
    });

    if (!ownerConfig) {
      return new NextResponse(EMPTY_TWIML, {
        status: 200,
        headers: { 'Content-Type': 'text/xml; charset=utf-8' },
      });
    }

    // Verify Twilio webhook signature when Auth Token & signature header are present
    const twilioSig = req.headers.get('x-twilio-signature');
    if (twilioSig && ownerConfig.Twilio_Auth_Token) {
      const host = req.headers.get('host') || '';
      const proto = req.headers.get('x-forwarded-proto') || (host.includes('localhost') ? 'http' : 'https');
      const fullUrl = `${proto}://${host}${new URL(req.url).pathname}`;
      const isValid = twilio.validateRequest(
        ownerConfig.Twilio_Auth_Token,
        twilioSig,
        fullUrl,
        params
      );
      if (!isValid) {
        return new NextResponse('Forbidden', { status: 403 });
      }
    }

    // Match contact by last 10 phone digits within studio
    const { data: studioContacts } = await supabase
      .from('Contacts')
      .select('Contact_ID, Name, Phone')
      .eq('user_id', ownerConfig.user_id);

    let matchedContact = (studioContacts || []).find(
      (c: any) => c.Phone && last10Digits(c.Phone) === fromDigits
    );

    if (!matchedContact) {
      const { data: createdContact } = await supabase
        .from('Contacts')
        .insert({
          user_id: ownerConfig.user_id,
          Name: fromPhone,
          Phone: fromPhone,
          Lead_Source: 'SMS',
        })
        .select('Contact_ID, Name, Phone')
        .single();
      matchedContact = createdContact || undefined;
    }

    let inquiryId: number | null = null;
    if (matchedContact) {
      const { data: latestInq } = await supabase
        .from('Inquiries')
        .select('Inquiry_ID')
        .eq('user_id', ownerConfig.user_id)
        .eq('Contact_ID', matchedContact.Contact_ID)
        .order('Inquiry_ID', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (latestInq) {
        inquiryId = latestInq.Inquiry_ID;
      } else {
        const { data: newInq } = await supabase
          .from('Inquiries')
          .insert({
            user_id: ownerConfig.user_id,
            Contact_ID: matchedContact.Contact_ID,
            Service_Type: 'SMS Inquiry',
            Pipeline_Stage: 'New Inquiry',
          })
          .select('Inquiry_ID')
          .single();
        inquiryId = newInq?.Inquiry_ID || null;
      }
    }

    if (inquiryId) {
      const senderName = matchedContact?.Name || fromPhone;
      await supabase.from('Communications').insert({
        user_id: ownerConfig.user_id,
        Inquiry_ID: inquiryId,
        Last_Contact_Date: new Date().toISOString(),
        Last_Contact_By: senderName,
        Message: `[SMS] ${smsBody}`,
        Proposal_Link: '',
      });

      try {
        await supabase.from('Notifications').insert({
          user_id: ownerConfig.user_id,
          Title: `New SMS from ${senderName}`,
          Message: smsBody.slice(0, 140),
          Link: '/dashboard/hub',
          Is_Read: false,
        });
      } catch {
        // Non-blocking notification insert
      }
    }

    return new NextResponse(EMPTY_TWIML, {
      status: 200,
      headers: { 'Content-Type': 'text/xml; charset=utf-8' },
    });
  } catch (err) {
    console.error('Twilio SMS webhook error:', err);
    return new NextResponse(EMPTY_TWIML, {
      status: 200,
      headers: { 'Content-Type': 'text/xml; charset=utf-8' },
    });
  }
}
