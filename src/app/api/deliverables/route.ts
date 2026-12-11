export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import { createClient as createServiceClient } from '@supabase/supabase-js';
import { slugifyName } from '@/lib/slugify';
import { ensurePortalPin, getPortalPinFromData, verifyPortalPin } from '@/lib/portal-pin';

export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const inquiryId = searchParams.get('inquiryId');

    if (!inquiryId) return NextResponse.json({ success: false, error: 'Missing inquiryId' }, { status: 400 });

    const { data, error } = await supabase
      .from('Deliverables')
      .select('*')
      .eq('Inquiry_ID', inquiryId)
      .eq('user_id', user.id)
      .order('Added_Date', { ascending: false });

    if (error) throw error;
    return NextResponse.json({ success: true, deliverables: data });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const body = await req.json();
    const { inquiryId, title, linkUrl, description } = body;

    const { data: userAuth } = await supabase.auth.getUser();
    if (!userAuth.user) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });

    const { data, error } = await supabase.from('Deliverables').insert({
      user_id: userAuth.user.id,
      Inquiry_ID: inquiryId,
      Title: title,
      Link_URL: linkUrl || null,
      Description: description || null
    }).select().single();

    if (error) throw error;

    // Send email to client
    try {
      const { data: config } = await supabase.from('AppConfig').select('Email_User, Email_Pass, Company_Name, Custom_Domain').eq('user_id', userAuth.user.id).single();
      const { data: inquiry } = await supabase.from('Inquiries').select('Contact_ID').eq('Inquiry_ID', inquiryId).eq('user_id', userAuth.user.id).single();
      if (config?.Email_User && config?.Email_Pass && inquiry?.Contact_ID) {
        const { data: contact } = await supabase.from('Contacts').select('Email, Name').eq('Contact_ID', inquiry.Contact_ID).eq('user_id', userAuth.user.id).single();
        if (contact?.Email) {
          const nodemailer = require('nodemailer');
          const transporter = nodemailer.createTransport({ service: 'gmail', auth: { user: config.Email_User, pass: config.Email_Pass } });
          const baseUrl = config.Custom_Domain ? `https://${config.Custom_Domain}` : req.nextUrl.origin;
          const slug = slugifyName(contact.Name);
          const portalLink = `${baseUrl}/portal/${slug}-${inquiryId}`;
          const portalPin = await ensurePortalPin(supabase, Number(inquiryId));
          await transporter.sendMail({
            from: `"${config.Company_Name}" <${config.Email_User}>`,
            to: contact.Email,
            subject: `New Deliverable Ready: ${title}`,
            html: `<div style="font-family: sans-serif; padding: 20px; max-width: 560px; color: #1e293b;">
              <h2>Your deliverable is ready!</h2>
              <p>Hi ${contact.Name.split(' ')[0]},</p>
              <p>We've uploaded a new deliverable: <strong>${title}</strong></p>
              ${description ? `<p>${description}</p>` : ''}
              <div style="margin: 20px 0; padding: 16px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; text-align: center;">
                <p style="margin: 0 0 6px; font-size: 12px; text-transform: uppercase; letter-spacing: 0.08em; color: #64748b; font-weight: 700;">Your Private Portal PIN</p>
                <p style="margin: 0 0 14px; font-size: 28px; font-weight: 800; letter-spacing: 0.25em; color: #0f172a;">${portalPin}</p>
                <a href="${portalLink}" style="display:inline-block; padding:10px 22px; background:#0f172a; color:#fff; text-decoration:none; border-radius:8px; font-weight:600;">View in Client Portal</a>
              </div>
            </div>`
          });
        }
      }
    } catch (e) {
      console.error("Failed to send deliverable email", e);
    }

    return NextResponse.json({ success: true, deliverable: data });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const supabase = await createClient();
    const body = await req.json();
    const { id, clientStatus, clientNotes, inquiryId } = body;

    if (!id || !inquiryId) return NextResponse.json({ success: false, error: 'Missing ID or inquiryId' }, { status: 400 });

    // Extract numeric inquiryId if passed as a slug like "jane-doe-42"
    const numericInquiryId = Number(
      String(inquiryId).includes('-')
        ? String(inquiryId).split('-').pop()
        : String(inquiryId)
    );
    if (!Number.isFinite(numericInquiryId)) {
      return NextResponse.json({ success: false, error: 'Invalid inquiryId' }, { status: 400 });
    }

    // Authorize either an authenticated studio user OR a valid portal PIN
    const { data: { user } } = await supabase.auth.getUser();
    const serviceClient = createServiceClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );

    if (!user) {
      const { data: inqRow } = await serviceClient
        .from('Inquiries')
        .select('Questionnaire_Data')
        .eq('Inquiry_ID', numericInquiryId)
        .single();
      const expectedPin = getPortalPinFromData(inqRow?.Questionnaire_Data);
      const providedPin = req.headers.get('x-portal-pin') || body.pin || '';
      if (!expectedPin || !verifyPortalPin(providedPin, expectedPin)) {
        return NextResponse.json({ success: false, error: 'Invalid or missing portal PIN' }, { status: 401 });
      }
    }

    const dbClient = user ? supabase : serviceClient;

    const { data: currentDeliverable } = await dbClient
      .from('Deliverables')
      .select('Client_Notes')
      .eq('Deliverable_ID', id)
      .eq('Inquiry_ID', numericInquiryId)
      .single();

    if (!currentDeliverable) {
      return NextResponse.json({ success: false, error: 'Deliverable not found' }, { status: 404 });
    }

    let newNotes = clientNotes;
    if (currentDeliverable?.Client_Notes && clientNotes) {
      newNotes = currentDeliverable.Client_Notes + '\n\n---\n\n' + clientNotes;
    } else if (currentDeliverable?.Client_Notes && !clientNotes) {
      newNotes = currentDeliverable.Client_Notes;
    }

    const { error } = await dbClient.from('Deliverables').update({
      Client_Status: clientStatus,
      Client_Notes: newNotes
    }).eq('Deliverable_ID', id).eq('Inquiry_ID', numericInquiryId);

    if (error) throw error;

    // Send email to admin if it's a revision or approved
    try {
      // Find admin config using inquiry to find user_id
      const { data: deliverable } = await supabase.from('Deliverables').select('user_id, Title').eq('Deliverable_ID', id).single();
      if (deliverable?.user_id) {
        const { data: config } = await supabase.from('AppConfig').select('Email_User, Email_Pass, Company_Name').eq('user_id', deliverable.user_id).single();
        if (config?.Email_User && config?.Email_Pass) {
          const nodemailer = require('nodemailer');
          const transporter = nodemailer.createTransport({ service: 'gmail', auth: { user: config.Email_User, pass: config.Email_Pass } });
          const subject = clientStatus === 'approved' ? `Deliverable Approved: ${deliverable.Title}` : `Revision Requested: ${deliverable.Title}`;
          await transporter.sendMail({
            from: `"${config.Company_Name} Notifications" <${config.Email_User.replace('@', '+notifications@')}>`,
            to: config.Email_User, // Send to admin
            subject: subject,
            html: `<div style="font-family: sans-serif; padding: 20px;">
              <h2>Client Feedback Received</h2>
              <p><strong>Deliverable:</strong> ${deliverable.Title}</p>
              <p><strong>Status:</strong> ${clientStatus}</p>
              <p><strong>Notes:</strong><br/>${clientNotes || 'No notes provided.'}</p>
            </div>`
          });
        }
      }
    } catch (e) {
      console.error("Failed to send feedback email", e);
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) return NextResponse.json({ success: false, error: 'Missing ID' }, { status: 400 });

    const { error } = await supabase.from('Deliverables').delete().eq('Deliverable_ID', id).eq('user_id', user.id);
    if (error) throw error;
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
