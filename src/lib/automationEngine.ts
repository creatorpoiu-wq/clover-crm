import { createClient } from '@/utils/supabase/server';
import nodemailer from 'nodemailer';
import { wrapWithGlobalBranding } from '@/lib/email-renderer';

interface AutomationPayload {
  inquiryId: number;
}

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
        }
      } catch (ruleErr) {
        console.error(`Error executing automation ${auto.Automation_ID}:`, ruleErr);
      }
    }
  } catch (error) {
    console.error('Automation Engine Global Error:', error);
  }
}

async function executeEmailAction(supabase: any, userId: string, template: any, inquiry: any) {
  const { data: config } = await supabase
    .from('AppConfig')
    .select('Email_User, Email_Pass, Company_Name, Email_Settings')
    .eq('user_id', userId)
    .single();

  if (!config || !config.Email_User || !config.Email_Pass) return;

  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: { user: config.Email_User, pass: config.Email_Pass },
  });

  const companyName = config.Company_Name || 'Your Studio';
  const contactName = inquiry.Contacts.Name || 'Client';
  const firstName = contactName.split(' ')[0] || contactName;

  const subject = String(template.Subject || '')
    .replace(/\[Name\]/g, firstName)
    .replace(/\[Full Name\]/g, contactName)
    .replace(/\[Company\]/g, companyName);
  const body = String(template.Body || '')
    .replace(/\[Name\]/g, firstName)
    .replace(/\[Full Name\]/g, contactName)
    .replace(/\[Company\]/g, companyName);

  let emailSettings: any = {};
  try {
    emailSettings = JSON.parse(config.Email_Settings || '{}') || {};
  } catch {
    emailSettings = {};
  }

  const innerHtml = `<div style="font-family: sans-serif; padding: 20px; line-height: 1.65; color: #1f2937;">${body.replace(/\n/g, '<br/>')}</div>`;
  const htmlBody = wrapWithGlobalBranding(
    innerHtml,
    companyName,
    emailSettings.global,
    emailSettings.global?.accentColor || '#0f766e'
  );

  await transporter.sendMail({
    from: `"${companyName}" <${config.Email_User}>`,
    to: inquiry.Contacts.Email,
    subject,
    html: htmlBody,
  });

  // Log outgoing automated email into Communications thread
  await supabase.from('Communications').insert({
    user_id: userId,
    Inquiry_ID: inquiry.Inquiry_ID,
    Last_Contact_Date: new Date().toISOString(),
    Last_Contact_By: `${companyName} (Automation)`,
    Message: `Subject: ${subject}\n\n${body}`,
    Proposal_Link: '',
  });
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
