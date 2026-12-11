import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import { createClient as createServiceClient } from '@supabase/supabase-js';
import nodemailer from 'nodemailer';
import { wrapWithGlobalBranding } from '@/lib/email-renderer';

function getServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  return createServiceClient(url, key);
}

export async function POST(req: NextRequest) {
  try {
    const authSupabase = await createClient();
    const { data: { user }, error: authError } = await authSupabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ success: false, error: 'Unauthorized.' }, { status: 401 });
    }
    const userId = user.id;

    const supabase = getServiceClient();
    const body = await req.json();
    const { name, subject, bodyHtml, audienceCriteria } = body;

    if (!name || !subject || !bodyHtml || !audienceCriteria) {
      return NextResponse.json({ success: false, error: 'Missing required fields' }, { status: 400 });
    }

    // 1. Fetch Email Credentials
    const { data: config } = await supabase
      .from('AppConfig')
      .select('Email_User, Email_Pass, Company_Name, Email_Settings')
      .eq('user_id', userId)
      .single();

    if (!config || !config.Email_User || !config.Email_Pass) {
      return NextResponse.json({ success: false, error: 'Email credentials not configured in Settings.' }, { status: 400 });
    }

    let emailSettings: any = {};
    try { emailSettings = JSON.parse(config.Email_Settings || '{}'); } catch { emailSettings = {}; }

    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: { user: config.Email_User, pass: config.Email_Pass }
    });

    const companyName = config.Company_Name || 'CRM';

    // 2. Fetch Contacts matching criteria
    let query = supabase.from("Contacts").select("Contact_ID, Name, Email").eq("user_id", userId).not('Email', 'is', null).neq('Email', '');

    if (audienceCriteria.type === 'pipeline') {
      const stages = Array.isArray(audienceCriteria.value)
        ? audienceCriteria.value.filter(Boolean)
        : audienceCriteria.value
          ? [audienceCriteria.value]
          : [];

      if (stages.length === 0) {
        return NextResponse.json({ success: false, error: 'Please select at least one pipeline stage.' }, { status: 400 });
      }

      const { data: inquiries } = await supabase.from("Inquiries")
        .select("Contact_ID")
        .eq("user_id", userId)
        .in("Pipeline_Stage", stages);
      
      if (inquiries && inquiries.length > 0) {
        const contactIds = Array.from(new Set(inquiries.map((i: any) => i.Contact_ID).filter(Boolean)));
        query = query.in('Contact_ID', contactIds);
      } else {
        return NextResponse.json({ success: false, error: 'No contacts found for the selected pipeline stage(s).' }, { status: 400 });
      }
    } else if (audienceCriteria.type === 'tags') {
      const tags = Array.isArray(audienceCriteria.value)
        ? audienceCriteria.value.filter(Boolean)
        : audienceCriteria.value
          ? [audienceCriteria.value]
          : [];

      if (tags.length === 0) {
        return NextResponse.json({ success: false, error: 'Please select at least one tag.' }, { status: 400 });
      }

      if (tags.length === 1) {
        query = query.ilike('Tags', `%${tags[0]}%`);
      } else {
        const orExpr = tags
          .map((t: string) => `Tags.ilike.%${String(t).replace(/[,()]/g, '')}%`)
          .join(',');
        query = query.or(orExpr);
      }
    }

    const { data: rawContacts, error: contactError } = await query;

    if (contactError || !rawContacts || rawContacts.length === 0) {
      return NextResponse.json({ success: false, error: 'No contacts found matching the criteria.' }, { status: 400 });
    }

    // Filter out any contacts who previously unsubscribed
    const { data: unsubscribedRows } = await supabase
      .from('Newsletter_Subscribers')
      .select('email')
      .eq('user_id', userId)
      .eq('status', 'unsubscribed');

    const unsubscribedSet = new Set(
      (unsubscribedRows || []).map((r: any) => String(r.email || '').trim().toLowerCase())
    );
    const contacts = rawContacts.filter(
      (c: any) => !unsubscribedSet.has(String(c.Email || '').trim().toLowerCase())
    );

    if (contacts.length === 0) {
      return NextResponse.json(
        { success: false, error: 'All matching contacts have unsubscribed from marketing emails.' },
        { status: 400 }
      );
    }

    // 3. Create Campaign Record
    const { data: campaign, error: campaignError } = await supabase.from("Marketing_Campaigns").insert({
      user_id: userId,
      name,
      subject,
      body_html: bodyHtml,
      audience_criteria: audienceCriteria,
      status: 'Sending',
      sent_count: 0
    }).select().single();

    if (campaignError || !campaign) {
      return NextResponse.json({ success: false, error: 'Failed to create campaign record.' }, { status: 500 });
    }

    // 4. Send in controlled concurrent batches (5 at a time) with unsubscribe footer & tracking pixel
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://clover-crm.vercel.app';
    let successCount = 0;
    const recipients: Array<{ id: any; status: string; error?: string }> = [];
    const BATCH_SIZE = 5;

    for (let i = 0; i < contacts.length; i += BATCH_SIZE) {
      const batch = contacts.slice(i, i + BATCH_SIZE);
      await Promise.all(
        batch.map(async (contact: any) => {
          const { data: recipient } = await supabase
            .from('Marketing_Campaign_Recipients')
            .insert({
              campaign_id: campaign.id,
              contact_id: contact.Contact_ID,
              email: contact.Email,
              status: 'Sending',
            })
            .select()
            .single();

          if (!recipient) return;

          const trackingPixelUrl = `${siteUrl}/api/marketing/track?rid=${recipient.id}`;
          const unsubscribeUrl = `${siteUrl}/api/marketing/unsubscribe?email=${encodeURIComponent(
            contact.Email
          )}&u=${encodeURIComponent(userId)}`;

          const htmlReadyBody = /<(p|div|table|ul|ol|h[1-6])\b/i.test(bodyHtml)
            ? bodyHtml
            : bodyHtml.replace(/\r?\n/g, '<br/>');
          let personalizedBody = htmlReadyBody.replace(/\[Name\]/gi, contact.Name || 'there');
          const personalizedSubject = subject.replace(/\[Name\]/gi, contact.Name || 'there');

          personalizedBody = wrapWithGlobalBranding(
            personalizedBody,
            companyName,
            emailSettings.global,
            undefined,
            'Marketing Campaign'
          );

          const unsubscribeBlock = `<div style="text-align:center;padding:12px 16px 20px;font-family:sans-serif;font-size:11px;color:#94a3b8;">You are receiving this email from ${companyName}. <a href="${unsubscribeUrl}" style="color:#64748b;text-decoration:underline;">Unsubscribe</a></div>`;
          const pixelTag = `<img src="${trackingPixelUrl}" width="1" height="1" style="display:none;" alt="" />`;
          personalizedBody = /<\/body>/i.test(personalizedBody)
            ? personalizedBody.replace(/<\/body>/i, `${unsubscribeBlock}${pixelTag}</body>`)
            : `${personalizedBody}${unsubscribeBlock}${pixelTag}`;

          try {
            await transporter.sendMail({
              from: `"${companyName}" <${config.Email_User}>`,
              to: contact.Email,
              subject: personalizedSubject,
              html: personalizedBody,
              headers: {
                'List-Unsubscribe': `<${unsubscribeUrl}>`,
              },
            });

            successCount++;
            recipients.push({ id: recipient.id, status: 'Sent' });
          } catch (err: any) {
            recipients.push({ id: recipient.id, status: 'Failed', error: err.message });
          }
        })
      );
    }

    // 5. Update Recipient Statuses in Bulk
    for (const r of recipients) {
      await supabase.from("Marketing_Campaign_Recipients")
        .update({ status: r.status, error_message: r.error || null })
        .eq('id', r.id);
    }

    // 6. Update Campaign Status
    await supabase.from("Marketing_Campaigns")
      .update({ status: 'Sent', sent_count: successCount, sent_at: new Date().toISOString() })
      .eq('id', campaign.id);

    return NextResponse.json({ success: true, sentCount: successCount });

  } catch (error: any) {
    console.error("Campaign Send Error:", error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
