import { NextRequest, NextResponse } from 'next/server';
import { createClient as createServiceClient } from '@supabase/supabase-js';

function getServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  return createServiceClient(url, key);
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { slug, rating, name, email, message, _hp } = body || {};

    // Silent honeypot check
    if (_hp) {
      return NextResponse.json({ success: true });
    }

    const cleanSlug = String(slug || '').trim();
    const cleanMessage = String(message || '').trim();
    const cleanName = String(name || '').trim() || 'Gallery Visitor';
    const cleanEmail = String(email || '').trim();
    const safeRating = Math.max(1, Math.min(5, Math.round(Number(rating) || 5)));

    if (!cleanSlug || !cleanMessage) {
      return NextResponse.json(
        { success: false, error: 'Please enter your feedback message.' },
        { status: 400 }
      );
    }

    const supabase = getServiceClient();

    // Look up gallery on server to derive authoritative studio owner user_id
    const { data: gallery, error: galleryErr } = await supabase
      .from('Galleries')
      .select('Gallery_ID, Title, Client_Name, User_ID')
      .eq('Slug', cleanSlug)
      .maybeSingle();

    if (galleryErr || !gallery?.User_ID) {
      return NextResponse.json({ success: false, error: 'Gallery not found.' }, { status: 404 });
    }

    const userId = gallery.User_ID;
    const stars = '★'.repeat(safeRating) + '☆'.repeat(5 - safeRating);
    const collectionName = gallery.Title || cleanSlug;

    // 1. Insert studio Notification so feedback surfaces immediately in Clover dashboard & mobile
    const { error: notifErr } = await supabase.from('Notifications').insert({
      user_id: userId,
      Title: `New Gallery Feedback (${safeRating}★) — ${collectionName}`,
      Message: `${cleanName}: ${cleanMessage.slice(0, 260)}`,
      Link: '/dashboard/galleries',
      Is_Read: false,
    });
    if (notifErr) {
      console.error('Gallery feedback notification insert error:', notifErr);
    }

    // 2. If email matches an existing contact/inquiry, log the feedback onto their thread as well
    if (cleanEmail) {
      const { data: contact } = await supabase
        .from('Contacts')
        .select('Contact_ID')
        .eq('user_id', userId)
        .ilike('Email', cleanEmail)
        .limit(1)
        .maybeSingle();

      if (contact?.Contact_ID) {
        const { data: inquiry } = await supabase
          .from('Inquiries')
          .select('Inquiry_ID')
          .eq('user_id', userId)
          .eq('Contact_ID', contact.Contact_ID)
          .order('Inquiry_ID', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (inquiry?.Inquiry_ID) {
          await supabase.from('Communications').insert({
            user_id: userId,
            Inquiry_ID: inquiry.Inquiry_ID,
            Last_Contact_By: cleanName,
            Last_Contact_Date: new Date().toISOString(),
            Message: `Gallery Feedback (${stars}) — ${collectionName}\n\n${cleanMessage}`,
            Proposal_Link: '',
          });
        }
      }
    }

    // 3. Optionally email studio owner if SMTP credentials are configured
    try {
      const { data: config } = await supabase
        .from('AppConfig')
        .select('Email_User, Email_Pass, Company_Name')
        .eq('user_id', userId)
        .maybeSingle();

      if (config?.Email_User && config?.Email_Pass) {
        const nodemailer = require('nodemailer');
        const transporter = nodemailer.createTransport({
          service: 'gmail',
          auth: { user: config.Email_User, pass: config.Email_Pass },
        });
        const companyName = config.Company_Name || 'Your Studio';
        await transporter.sendMail({
          from: `"${companyName} Notifications" <${config.Email_User.replace('@', '+notifications@')}>`,
          to: config.Email_User,
          ...(cleanEmail ? { replyTo: cleanEmail } : {}),
          subject: `New Gallery Feedback (${safeRating}★) — ${collectionName}`,
          html: `
            <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#FAF9F6;padding:32px 20px;color:#1C1D22;">
              <div style="max-width:540px;margin:0 auto;background:#FFFFFF;border:1px solid #E6E3DC;border-radius:14px;padding:28px;">
                <p style="font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#0F766E;margin:0 0 8px;">Gallery Feedback</p>
                <h2 style="margin:0 0 6px;font-size:20px;">${collectionName}</h2>
                <p style="margin:0 0 18px;font-size:16px;color:#B45309;letter-spacing:2px;">${stars}</p>
                <p style="margin:0 0 16px;font-size:14px;line-height:1.6;white-space:pre-wrap;color:#1C1D22;">${cleanMessage.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</p>
                <p style="margin:0;font-size:12px;color:#6B6E76;">From: <strong>${cleanName.replace(/</g, '&lt;')}</strong>${cleanEmail ? ` (${cleanEmail.replace(/</g, '&lt;')})` : ''}</p>
              </div>
            </div>
          `,
        });
      }
    } catch (mailErr) {
      console.error('Gallery feedback notification email error:', mailErr);
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('Gallery Feedback POST error:', err);
    return NextResponse.json(
      { success: false, error: 'Unable to submit feedback right now.' },
      { status: 500 }
    );
  }
}
