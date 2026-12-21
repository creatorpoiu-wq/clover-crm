import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/utils/supabase/server';
import nodemailer from 'nodemailer';
import { wrapWithGlobalBranding } from '@/lib/email-renderer';
import { signCommTrackToken } from '@/lib/comm-tracking';
import { checkRateLimit } from '@/lib/rate-limit';

const sendEmailSchema = z.object({
  contactId: z.union([z.number().int().positive(), z.string().regex(/^\d+$/)]),
  templateId: z.union([z.number().int().positive(), z.string().regex(/^\d+$/)]).optional().nullable(),
  subject: z.string().max(500).optional().nullable(),
  body: z.string().max(100_000).optional().nullable(),
  attachments: z.array(z.any()).max(10).optional().nullable(),
  communicationId: z.union([z.number(), z.string()]).optional().nullable(),
});

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: userAuth } = await supabase.auth.getUser();
    if (!userAuth.user) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });

    const rl = await checkRateLimit(req, {
      key: `send-email:${userAuth.user.id}`,
      limit: 60,
      windowSeconds: 600,
    });
    if (!rl.allowed) {
      return NextResponse.json(
        { success: false, error: 'Too many emails sent recently. Please wait a few minutes.' },
        { status: 429 }
      );
    }

    const rawBody = await req.json().catch(() => null);
    const parsed = sendEmailSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: 'Invalid email request payload.' }, { status: 400 });
    }
    const { contactId, templateId, subject, body, attachments, communicationId } = parsed.data;

    // 1. Get contact email and name (scoped to current user)
    const { data: contact, error: contactError } = await supabase
      .from('Contacts')
      .select('Name, Email')
      .eq('Contact_ID', contactId)
      .eq('user_id', userAuth.user.id)
      .single();

    if (contactError || !contact || !contact.Email) {
      return NextResponse.json({ success: false, error: 'Contact does not have a valid email address.' }, { status: 400 });
    }

    // 2. Handle template or free-form content
    let parsedSubject = '';
    let parsedBody = '';
    const clientName = contact.Name.split(' ')[0];

    if (templateId) {
      const { data: template, error: templateError } = await supabase
        .from('EmailTemplates')
        .select('Subject, Body')
        .eq('Template_ID', templateId)
        .eq('user_id', userAuth.user.id)
        .single();

      if (templateError || !template) {
        return NextResponse.json({ success: false, error: 'Selected template not found.' }, { status: 400 });
      }

      parsedBody = template.Body
        .replace(/\[Name\]/gi, clientName)
        .replace(/\[Client Name\]/gi, contact.Name)
        .replace(/\{Name\}/gi, clientName)
        .replace(/\{Client Name\}/gi, contact.Name)
        .replace(/\n/g, '<br/>');

      parsedSubject = template.Subject
        .replace(/\[Name\]/gi, clientName)
        .replace(/\[Client Name\]/gi, contact.Name)
        .replace(/\{Name\}/gi, clientName)
        .replace(/\{Client Name\}/gi, contact.Name);
    } else {
      if (!subject || !body) {
        return NextResponse.json({ success: false, error: 'Subject and body are required for free-form emails.' }, { status: 400 });
      }
      parsedSubject = subject;
      parsedBody = body.replace(/\n/g, '<br/>');
    }

    // 3. Get App Config for SMTP credentials
    const { data: config, error: configError } = await supabase
      .from('AppConfig')
      .select('Email_User, Email_Pass, Company_Name, Email_Settings')
      .eq('user_id', userAuth.user.id)
      .single();

    if (configError || !config || !config.Email_User || !config.Email_Pass) {
      return NextResponse.json({ success: false, error: 'Email configuration is missing. Please set up your SMTP credentials in Settings.' }, { status: 400 });
    }

    // 4. Configure Nodemailer Transporter
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: { user: config.Email_User, pass: config.Email_Pass }
    });

    const companyName = config.Company_Name || '';
    
    let emailSettings: any = {};
    try { emailSettings = JSON.parse(config.Email_Settings || '{}'); } catch { emailSettings = {}; }

    const innerHtml = `
      <div style="font-size: 16px; line-height: 1.6;">
        ${parsedBody}
      </div>
    `;

    let emailHtml = wrapWithGlobalBranding(innerHtml, companyName, emailSettings.global, undefined, parsedSubject);

    if (communicationId) {
      const host = req.headers.get('host') || '';
      const proto = req.headers.get('x-forwarded-proto') || (host.includes('localhost') ? 'http' : 'https');
      const baseUrl =
        process.env.NEXT_PUBLIC_BASE_URL ||
        process.env.NEXT_PUBLIC_SITE_URL ||
        (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : `${proto}://${host}`);
      if (baseUrl && !baseUrl.includes('undefined')) {
        const sig = signCommTrackToken(userAuth.user.id, communicationId);
        const pixelUrl = `${baseUrl.replace(/\/$/, '')}/api/communications/track?u=${encodeURIComponent(
          userAuth.user.id
        )}&c=${encodeURIComponent(String(communicationId))}&sig=${encodeURIComponent(sig)}`;
        const pixelTag = `<img src="${pixelUrl}" width="1" height="1" alt="" style="display:none;border:0;width:1px;height:1px;" />`;
        emailHtml = emailHtml.includes('</body>')
          ? emailHtml.replace('</body>', `${pixelTag}</body>`)
          : `${emailHtml}${pixelTag}`;
      }
    }

    // Build optional Nodemailer attachments
    const mailAttachments = Array.isArray(attachments)
      ? attachments
          .filter((a: any) => a && a.filename && a.content)
          .slice(0, 5)
          .map((a: any) => ({
            filename: String(a.filename),
            content: String(a.content),
            encoding: 'base64' as const,
            ...(a.contentType ? { contentType: String(a.contentType) } : {}),
          }))
      : undefined;

    // 5. Send the Email
    await transporter.sendMail({
      from: `"${companyName}" <${config.Email_User}>`,
      to: contact.Email,
      subject: parsedSubject,
      html: emailHtml,
      ...(mailAttachments && mailAttachments.length > 0 ? { attachments: mailAttachments } : {}),
    });

    return NextResponse.json({ success: true, message: 'Email sent successfully.' });
  } catch (error: any) {
    console.error('Send Email API Error:', error);
    return NextResponse.json({ success: false, error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
