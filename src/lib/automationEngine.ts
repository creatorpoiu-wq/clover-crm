import crypto from 'crypto';
import { createClient } from '@/utils/supabase/server';
import nodemailer from 'nodemailer';
import { wrapWithGlobalBranding } from '@/lib/email-renderer';
import { parseEmailSettingsJson } from '@/lib/app-config-meta';

interface AutomationPayload {
  inquiryId: number;
}

export const DATE_RELATIVE_TRIGGERS = [
  'days_before_event',
  'days_after_event',
  'days_before_invoice_due',
  'anniversary_after_event',
] as const;

export async function runAutomations(triggerEvent: string, payload: AutomationPayload) {
  try {
    const supabase = await createClient();

    // 1. Fetch required context (Inquiry, Contact) first to know the owning user_id
    const { data: inquiry } = await supabase
      .from('Inquiries')
      .select(`
        *,
        Contacts!inner(Name, Email, Phone)
      `)
      .eq('Inquiry_ID', payload.inquiryId)
      .single();

    if (!inquiry) return;

    const userId = inquiry.user_id;

    // 2. Fetch active automations scoped to this user for this trigger
    const { data: automations, error: autoError } = await supabase
      .from('Automations')
      .select('*, EmailTemplates(*)')
      .eq('user_id', userId)
      .eq('Trigger_Event', triggerEvent)
      .eq('Is_Active', true);

    if (autoError || !automations || automations.length === 0) {
      return;
    }

    // 3. Process each automation rule
    for (const auto of automations) {
      try {
        const delayDays = Number(auto.Action_Payload?.delay_days || 0);

        if (auto.Action === 'send_email' && auto.EmailTemplates && inquiry.Contacts?.Email) {
          if (delayDays > 0) {
            await scheduleDelayedEmailAsReminder(supabase, userId, auto, inquiry, delayDays);
          } else {
            await executeEmailAction(supabase, userId, auto.EmailTemplates, inquiry);
          }
        } else if (auto.Action === 'create_reminder') {
          await executeReminderAction(supabase, userId, auto, inquiry);
        } else if (auto.Action === 'create_notification') {
          await executeNotificationAction(supabase, userId, auto, inquiry, triggerEvent);
        } else {
          await executeDocumentOrPromoAction(supabase, userId, auto, inquiry);
        }
      } catch (ruleErr) {
        console.error(`Error executing automation ${auto.Automation_ID}:`, ruleErr);
      }
    }
  } catch (error) {
    console.error('Automation Engine Global Error:', error);
  }
}

function getBaseSiteUrl(): string {
  return (
    process.env.NEXT_PUBLIC_BASE_URL ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    'https://clover-crm.vercel.app'
  ).replace(/\/+$/, '');
}

async function sendBrandedStudioEmail(params: {
  supabase: any;
  userId: string;
  inquiry: any;
  subject: string;
  bodyHtml: string;
  plainLogMessage: string;
}) {
  const { supabase, userId, inquiry, subject, bodyHtml, plainLogMessage } = params;
  const emailTo = inquiry.Contacts?.Email;
  if (!emailTo) return false;

  const { data: config } = await supabase
    .from('AppConfig')
    .select('Email_User, Email_Pass, Company_Name, Email_Settings')
    .eq('user_id', userId)
    .single();

  if (!config || !config.Email_User || !config.Email_Pass) return false;

  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: { user: config.Email_User, pass: config.Email_Pass },
  });

  const companyName = config.Company_Name || 'Your Studio';
  const emailSettings = parseEmailSettingsJson(config.Email_Settings);
  const htmlBody = wrapWithGlobalBranding(
    `<div style="font-family: sans-serif; padding: 20px; line-height: 1.65; color: #1f2937;">${bodyHtml}</div>`,
    companyName,
    emailSettings.global,
    emailSettings.global?.accentColor || '#0f766e'
  );

  await transporter.sendMail({
    from: `"${companyName}" <${config.Email_User}>`,
    to: emailTo,
    subject,
    html: htmlBody,
  });

  await supabase.from('Communications').insert({
    user_id: userId,
    Inquiry_ID: inquiry.Inquiry_ID,
    Last_Contact_Date: new Date().toISOString(),
    Last_Contact_By: `${companyName} (Automation)`,
    Message: `Subject: ${subject}\n\n${plainLogMessage}`,
    Proposal_Link: '',
  });

  return true;
}

async function executeEmailAction(supabase: any, userId: string, template: any, inquiry: any) {
  const { data: config } = await supabase
    .from('AppConfig')
    .select('Company_Name')
    .eq('user_id', userId)
    .maybeSingle();

  const companyName = config?.Company_Name || 'Your Studio';
  const contactName = inquiry.Contacts?.Name || 'Client';
  const firstName = contactName.split(' ')[0] || contactName;

  const subject = String(template.Subject || '')
    .replace(/\[Name\]/g, firstName)
    .replace(/\[Full Name\]/g, contactName)
    .replace(/\[Company\]/g, companyName);
  const body = String(template.Body || '')
    .replace(/\[Name\]/g, firstName)
    .replace(/\[Full Name\]/g, contactName)
    .replace(/\[Company\]/g, companyName);

  await sendBrandedStudioEmail({
    supabase,
    userId,
    inquiry,
    subject,
    bodyHtml: body.replace(/\n/g, '<br/>'),
    plainLogMessage: body,
  });
}

async function executeDocumentOrPromoAction(
  supabase: any,
  userId: string,
  automation: any,
  inquiry: any
): Promise<boolean> {
  const action = String(automation.Action || '');
  const payload = automation.Action_Payload || {};
  const baseUrl = getBaseSiteUrl();
  const portalUrl = `${baseUrl}/portal/${inquiry.Inquiry_ID}`;
  const contactName = inquiry.Contacts?.Name || 'there';
  const firstName = contactName.split(' ')[0] || contactName;
  const pin = inquiry.Questionnaire_Data?._portal_pin;

  const { data: cfg } = await supabase
    .from('AppConfig')
    .select('Company_Name, Email_Settings')
    .eq('user_id', userId)
    .maybeSingle();
  const companyName = cfg?.Company_Name || 'Your Studio';

  if (action === 'send_questionnaire') {
    const customNote =
      payload.reminder_text ||
      'Please take a few minutes to review and complete your planning questionnaire and shoot-day timeline inside your Client Portal.';
    const subject = `${companyName} — Your Planning Questionnaire & Timeline`;
    const bodyHtml = `
      <p>Hi ${firstName},</p>
      <p>${customNote}</p>
      ${pin ? `<p><strong>Portal PIN:</strong> <code>${pin}</code></p>` : ''}
      <p><a href="${portalUrl}" style="display:inline-block;padding:12px 22px;background:#35885B;color:#fff;text-decoration:none;border-radius:8px;font-weight:700;">Open Client Portal</a></p>
    `;
    return sendBrandedStudioEmail({
      supabase,
      userId,
      inquiry,
      subject,
      bodyHtml,
      plainLogMessage: `${customNote}\n\nPortal: ${portalUrl}${pin ? ` (PIN: ${pin})` : ''}`,
    });
  }

  if (action === 'send_invoice_reminder') {
    const { data: unpaidInvoices } = await supabase
      .from('Invoices')
      .select('Invoice_ID, Total_Amount, Due_Date, Status')
      .eq('Inquiry_ID', inquiry.Inquiry_ID)
      .eq('user_id', userId)
      .in('Status', ['Sent', 'Pending', 'Overdue'])
      .order('Due_Date', { ascending: true });

    if (!unpaidInvoices || unpaidInvoices.length === 0) {
      // Skip silently if everything is already paid
      return false;
    }

    const totalRemaining = unpaidInvoices.reduce(
      (sum: number, i: any) => sum + (Number(i.Total_Amount) || 0),
      0
    );
    const nextInv = unpaidInvoices[0];
    const subject = `${companyName} — Friendly Payment Reminder (Due ${nextInv.Due_Date})`;
    const bodyHtml = `
      <p>Hi ${firstName},</p>
      <p>${payload.reminder_text || 'Just a friendly reminder that you have an upcoming payment balance on your studio account.'}</p>
      <p><strong>Invoice #${nextInv.Invoice_ID}:</strong> $${Number(nextInv.Total_Amount || 0).toFixed(2)} (Total outstanding: $${totalRemaining.toFixed(2)})</p>
      ${pin ? `<p><strong>Portal PIN:</strong> <code>${pin}</code></p>` : ''}
      <p><a href="${portalUrl}" style="display:inline-block;padding:12px 22px;background:#1C1D22;color:#fff;text-decoration:none;border-radius:8px;font-weight:700;">View &amp; Pay Invoice</a></p>
    `;
    return sendBrandedStudioEmail({
      supabase,
      userId,
      inquiry,
      subject,
      bodyHtml,
      plainLogMessage: `Payment reminder sent for Invoice #${nextInv.Invoice_ID} ($${totalRemaining.toFixed(2)} remaining). Portal: ${portalUrl}`,
    });
  }

  if (action === 'send_contract') {
    const templateId = payload.contract_template_id;
    let contractToken = '';
    let contractTitle = 'Studio Service Agreement';

    const { data: existingUnsigned } = await supabase
      .from('Contracts')
      .select('Contract_ID, Contract_Title, Sign_Token')
      .eq('Inquiry_ID', inquiry.Inquiry_ID)
      .eq('user_id', userId)
      .neq('Status', 'Signed')
      .order('Contract_ID', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (existingUnsigned?.Sign_Token) {
      contractToken = existingUnsigned.Sign_Token;
      contractTitle = existingUnsigned.Contract_Title || contractTitle;
    } else if (templateId) {
      const { data: tmpl } = await supabase
        .from('Contracts')
        .select('Contract_Title, Contract_Text')
        .eq('Contract_ID', Number(templateId))
        .eq('user_id', userId)
        .maybeSingle();
      if (tmpl) {
        contractTitle = tmpl.Contract_Title || contractTitle;
        const freshToken = crypto.randomBytes(16).toString('hex');
        const filledText = String(tmpl.Contract_Text || '')
          .replace(/\[Client Name\]|\[Name\]/gi, contactName)
          .replace(/\[Company\]/gi, companyName)
          .replace(/\[Event Date\]/gi, inquiry.Event_Date || 'TBD');
        const { data: inserted } = await supabase
          .from('Contracts')
          .insert({
            user_id: userId,
            Inquiry_ID: inquiry.Inquiry_ID,
            Contract_Title: contractTitle,
            Contract_Text: filledText,
            Status: 'Sent',
            Sign_Token: freshToken,
            Sent_Date: new Date().toISOString().split('T')[0],
          })
          .select('Sign_Token')
          .single();
        contractToken = inserted?.Sign_Token || '';
      }
    }

    const signUrl = contractToken ? `${baseUrl}/sign/${contractToken}` : portalUrl;
    const subject = `${companyName} — Please Review & Sign: ${contractTitle}`;
    const bodyHtml = `
      <p>Hi ${firstName},</p>
      <p>${payload.reminder_text || 'Your agreement is ready for review and electronic signature.'}</p>
      <p><a href="${signUrl}" style="display:inline-block;padding:12px 22px;background:#35885B;color:#fff;text-decoration:none;border-radius:8px;font-weight:700;">Review &amp; Sign Agreement</a></p>
    `;
    return sendBrandedStudioEmail({
      supabase,
      userId,
      inquiry,
      subject,
      bodyHtml,
      plainLogMessage: `Contract signing link sent: ${signUrl}`,
    });
  }

  if (action === 'send_gallery_promo') {
    const { data: gallery } = await supabase
      .from('Galleries')
      .select('Slug, Title, Client_Name')
      .eq('User_ID', userId)
      .eq('Is_Published', true)
      .ilike('Client_Name', `%${firstName}%`)
      .order('Gallery_ID', { ascending: false })
      .limit(1)
      .maybeSingle();

    const storeUrl = gallery?.Slug
      ? `${baseUrl}/gallery/${gallery.Slug}/store`
      : portalUrl;
    const galleryUrl = gallery?.Slug ? `${baseUrl}/gallery/${gallery.Slug}` : portalUrl;
    const banner = parseEmailSettingsJson(cfg?.Email_Settings)._store_settings?.saleBanner;

    const subject = `${companyName} — Relive Your Memories${banner?.couponCode ? ` (${banner.discountPct || 15}% Off Prints)` : ''}`;
    const bodyHtml = `
      <p>Hi ${firstName},</p>
      <p>${payload.reminder_text || 'We hope you have been loving your photographs! Your gallery & heirloom Print Store remain open if you would like framed wall art or keepsake prints.'}</p>
      ${banner?.couponCode ? `<p><strong>Special Print Code:</strong> <code>${banner.couponCode}</code></p>` : ''}
      <p><a href="${storeUrl}" style="display:inline-block;padding:12px 22px;background:#1C1D22;color:#fff;text-decoration:none;border-radius:8px;font-weight:700;">Browse Print Store</a></p>
      <p style="font-size:12px;color:#6b7280;"><a href="${galleryUrl}">Open Full Gallery</a></p>
    `;
    return sendBrandedStudioEmail({
      supabase,
      userId,
      inquiry,
      subject,
      bodyHtml,
      plainLogMessage: `Gallery & Print Store follow-up sent: ${storeUrl}`,
    });
  }

  return false;
}

/**
 * Evaluates date-relative automations (`days_before_event`, `days_after_event`,
 * `days_before_invoice_due`, `anniversary_after_event`) once per inquiry + rule.
 */
export async function runDateRelativeAutomations(
  supabase: any,
  scopedUserId?: string
): Promise<number> {
  let query = supabase
    .from('Automations')
    .select('*, EmailTemplates(*)')
    .in('Trigger_Event', [...DATE_RELATIVE_TRIGGERS])
    .eq('Is_Active', true);

  if (scopedUserId) {
    query = query.eq('user_id', scopedUserId);
  }

  const { data: rules, error } = await query;
  if (error || !rules || rules.length === 0) return 0;

  const today = new Date();
  const todayUtc = new Date(
    Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate())
  );
  const todayYmd = todayUtc.toISOString().split('T')[0];

  const userIds = [...new Set(rules.map((r: any) => r.user_id))];
  const { data: inquiries } = await supabase
    .from('Inquiries')
    .select(`
      Inquiry_ID, user_id, Contact_ID, Service_Type, Event_Date, Pipeline_Stage, Questionnaire_Data,
      Contacts!inner(Name, Email, Phone)
    `)
    .in('user_id', userIds)
    .neq('Pipeline_Stage', 'Lost');

  if (!inquiries || inquiries.length === 0) return 0;

  // Preload unpaid invoices when any rule uses `days_before_invoice_due`
  const hasInvoiceRule = rules.some((r: any) => r.Trigger_Event === 'days_before_invoice_due');
  const unpaidByInquiry = new Map<number, any[]>();
  if (hasInvoiceRule) {
    const { data: invs } = await supabase
      .from('Invoices')
      .select('Invoice_ID, Inquiry_ID, Due_Date, Total_Amount, Status')
      .in('user_id', userIds)
      .in('Status', ['Sent', 'Pending', 'Overdue']);
    for (const inv of invs || []) {
      const list = unpaidByInquiry.get(inv.Inquiry_ID) || [];
      list.push(inv);
      unpaidByInquiry.set(inv.Inquiry_ID, list);
    }
  }

  let firedCount = 0;

  for (const rule of rules) {
    const offsetDays = Math.max(0, Math.round(Number(rule.Action_Payload?.offset_days ?? rule.Action_Payload?.delay_days ?? 7)));
    const matchingInquiries = inquiries.filter((i: any) => i.user_id === rule.user_id);

    for (const inq of matchingInquiries) {
      const qd =
        inq.Questionnaire_Data && typeof inq.Questionnaire_Data === 'object'
          ? { ...inq.Questionnaire_Data }
          : {};
      const firedMap =
        qd._fired_automations && typeof qd._fired_automations === 'object'
          ? { ...qd._fired_automations }
          : {};

      const firedKey = `${rule.Automation_ID}_${rule.Trigger_Event === 'anniversary_after_event' ? todayUtc.getUTCFullYear() : 'once'}`;
      if (firedMap[firedKey]) continue;

      let shouldFire = false;

      if (rule.Trigger_Event === 'days_before_event' && inq.Event_Date) {
        const targetDate = new Date(todayUtc.getTime() + offsetDays * 86400000)
          .toISOString()
          .split('T')[0];
        if (String(inq.Event_Date).split('T')[0] === targetDate) shouldFire = true;
      } else if (rule.Trigger_Event === 'days_after_event' && inq.Event_Date) {
        const targetDate = new Date(todayUtc.getTime() - offsetDays * 86400000)
          .toISOString()
          .split('T')[0];
        if (String(inq.Event_Date).split('T')[0] === targetDate) shouldFire = true;
      } else if (rule.Trigger_Event === 'anniversary_after_event' && inq.Event_Date) {
        const evYmd = String(inq.Event_Date).split('T')[0];
        const parts = evYmd.split('-');
        if (parts.length === 3) {
          const evYear = Number(parts[0]);
          const md = `${parts[1]}-${parts[2]}`;
          const todayMd = todayYmd.slice(5);
          if (todayUtc.getUTCFullYear() > evYear && md === todayMd) {
            shouldFire = true;
          }
        }
      } else if (rule.Trigger_Event === 'days_before_invoice_due') {
        const unpaid = unpaidByInquiry.get(inq.Inquiry_ID) || [];
        const targetDue = new Date(todayUtc.getTime() + offsetDays * 86400000)
          .toISOString()
          .split('T')[0];
        if (unpaid.some((u) => String(u.Due_Date || '').split('T')[0] === targetDue)) {
          shouldFire = true;
        }
      }

      if (!shouldFire) continue;

      try {
        if (rule.Action === 'send_email' && rule.EmailTemplates) {
          await executeEmailAction(supabase, rule.user_id, rule.EmailTemplates, inq);
        } else if (rule.Action === 'create_reminder') {
          await executeReminderAction(supabase, rule.user_id, rule, inq);
        } else if (rule.Action === 'create_notification') {
          await executeNotificationAction(supabase, rule.user_id, rule, inq, rule.Trigger_Event);
        } else {
          await executeDocumentOrPromoAction(supabase, rule.user_id, rule, inq);
        }

        firedMap[firedKey] = new Date().toISOString();
        await supabase
          .from('Inquiries')
          .update({ Questionnaire_Data: { ...qd, _fired_automations: firedMap } })
          .eq('Inquiry_ID', inq.Inquiry_ID);

        firedCount++;
      } catch (err) {
        console.error(`[DateRelativeAutomation] Failed rule ${rule.Automation_ID}:`, err);
      }
    }
  }

  return firedCount;
}

async function scheduleDelayedEmailAsReminder(
  supabase: any,
  userId: string,
  automation: any,
  inquiry: any,
  delayDays: number
) {
  const dueDate = new Date();
  dueDate.setDate(dueDate.getDate() + delayDays);
  const templateTitle = automation.EmailTemplates?.Title || 'Email Template';
  const templateSubject = automation.EmailTemplates?.Subject || '';

  await supabase.from('Reminders').insert({
    user_id: userId,
    Inquiry_ID: inquiry.Inquiry_ID,
    Reminder_Type: 'Automation Email',
    Due_Date: dueDate.toISOString(),
    Notes: `Scheduled Follow-Up (${templateTitle}): ${templateSubject}`,
    Channel: 'Email',
    Is_Completed: 0,
  });
}

async function executeReminderAction(supabase: any, userId: string, automation: any, inquiry: any) {
  const payload = automation.Action_Payload || {};
  const reminderText = payload.reminder_text || `Automated Reminder for ${inquiry.Contacts?.Name}`;
  const dueInDays = Number(payload.delay_days ?? payload.due_in_days ?? 1);

  const dueDate = new Date();
  dueDate.setDate(dueDate.getDate() + Math.max(0, dueInDays));

  await supabase.from('Reminders').insert({
    user_id: userId,
    Inquiry_ID: inquiry.Inquiry_ID,
    Reminder_Type: 'Automation',
    Due_Date: dueDate.toISOString(),
    Notes: reminderText,
    Channel: 'Email',
    Is_Completed: 0,
  });
}

async function executeNotificationAction(
  supabase: any,
  userId: string,
  automation: any,
  inquiry: any,
  triggerEvent: string
) {
  const payload = automation.Action_Payload || {};
  const clientName = inquiry.Contacts?.Name || 'Client';
  await supabase.from('Notifications').insert({
    user_id: userId,
    Title: payload.notification_title || `Automation Triggered: ${clientName}`,
    Message:
      payload.reminder_text ||
      `${clientName} triggered "${triggerEvent}" (${inquiry.Service_Type || 'Project'}).`,
    Link: `/dashboard/contacts/${inquiry.Contact_ID || ''}`,
    Is_Read: false,
  });
}
