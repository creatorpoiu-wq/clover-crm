import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { createClient as createServerClient } from '@/utils/supabase/server';
import twilio from 'twilio';
import nodemailer from 'nodemailer';
import { wrapWithGlobalBranding } from '@/lib/email-renderer';
import { parseEmailSettingsJson } from '@/lib/app-config-meta';
import {
  calculateInvoiceTotals,
  isInvoicePastGracePeriod,
  normalizeBillingDefaults,
} from '@/lib/invoice-pricing';
import { chargeStripeOffSession } from '@/lib/stripe-client';
import { runDateRelativeAutomations } from '@/lib/automationEngine';

export async function GET(req: NextRequest) {
  return handleProcessReminders(req);
}

export async function POST(req: NextRequest) {
  return handleProcessReminders(req);
}

async function handleProcessReminders(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const testMode = searchParams.get('test');

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Check authenticated studio user (via cookies or Bearer JWT) or Vercel CRON_SECRET
    const serverSupabase = await createServerClient();
    const { data: { user: cookieUser } } = await serverSupabase.auth.getUser();
    const authHeader = req.headers.get('authorization') || '';
    const cronSecret = process.env.CRON_SECRET;
    const isCronAuthorized = Boolean(cronSecret && authHeader === `Bearer ${cronSecret}`);

    let authedUser = cookieUser;
    if (!authedUser && authHeader.startsWith('Bearer ') && !isCronAuthorized) {
      const { data: { user: tokenUser } } = await supabase.auth.getUser(authHeader.replace('Bearer ', ''));
      authedUser = tokenUser;
    }

    if (testMode === 'sms') {
      if (!authedUser) {
        return NextResponse.json({ success: false, error: 'Unauthorized to test SMS' }, { status: 401 });
      }

      const { data: config } = await supabase.from('AppConfig').select('*').eq('user_id', authedUser.id).single();
      if (!config || !config.Twilio_Account_SID || !config.Twilio_Auth_Token || !config.Twilio_Phone_Number) {
        return NextResponse.json({ success: false, error: 'Twilio is not configured.' }, { status: 400 });
      }

      const client = twilio(config.Twilio_Account_SID, config.Twilio_Auth_Token);
      try {
        await client.messages.create({
          body: `Test message from ${config.Company_Name || 'Clover'}!`,
          from: config.Twilio_Phone_Number,
          to: config.Twilio_Phone_Number 
        });
        return NextResponse.json({ success: true, message: 'Test SMS sent.' });
      } catch (err: any) {
        console.error("Twilio test error:", err);
        return NextResponse.json({ success: false, error: err.message }, { status: 500 });
      }
    }

    // Require either CRON_SECRET (for all-tenant cron) or an authenticated studio user (scoped to their own reminders)
    if (!isCronAuthorized && !authedUser) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    // Normal processing mode: end-of-day UTC boundary avoids 1-day delay on ISO timestamps
    const endOfToday = `${new Date().toISOString().split('T')[0]}T23:59:59.999Z`;
    
    let reminderQuery = supabase
      .from('Reminders')
      .select(`
        Reminder_ID, 
        user_id,
        Channel, 
        Notes, 
        Due_Date,
        Inquiries!inner ( Event_Date, Contacts!inner ( Name, Email, Phone ) )
      `)
      .eq('Is_Completed', 0)
      .lte('Due_Date', endOfToday);

    if (!isCronAuthorized && authedUser) {
      reminderQuery = reminderQuery.eq('user_id', authedUser.id);
    }

    const { data: dueReminders, error: remError } = await reminderQuery;

    if (remError) throw remError;

    // Also scan unpaid invoices whose Due_Date is today/past-due:
    // 1) Process Auto-Pay if enabled & client saved a card
    // 2) Mark overdue invoices & apply configured late-fee metadata past grace period
    const todayDateOnly = new Date().toISOString().split('T')[0];
    let overdueCount = 0;
    let autoPaidCount = 0;
    try {
      let dueInvQuery = supabase
        .from('Invoices')
        .select('Invoice_ID, user_id, Inquiry_ID, Due_Date, Total_Amount, Status, Inquiries(Questionnaire_Data)')
        .in('Status', ['Sent', 'Pending', 'Overdue'])
        .lte('Due_Date', todayDateOnly);

      if (!isCronAuthorized && authedUser) {
        dueInvQuery = dueInvQuery.eq('user_id', authedUser.id);
      }

      const { data: dueInvoices } = await dueInvQuery;
      const sweepUserIds = [...new Set((dueInvoices || []).map((i: any) => i.user_id))];
      const sweepCfgMap = new Map<string, any>();
      if (sweepUserIds.length > 0) {
        const { data: cfgs } = await supabase
          .from('AppConfig')
          .select('user_id, Email_Settings')
          .in('user_id', sweepUserIds);
        (cfgs || []).forEach((c: any) => sweepCfgMap.set(c.user_id, c));
      }

      for (const inv of dueInvoices || []) {
        const cfg = sweepCfgMap.get(inv.user_id);
        const emailMeta = parseEmailSettingsJson(cfg?.Email_Settings);
        const stripeMeta = emailMeta._stripe_config || {};
        const billingDefaults = normalizeBillingDefaults(emailMeta._billing_defaults);
        const inqObj = Array.isArray((inv as any).Inquiries) ? (inv as any).Inquiries[0] : (inv as any).Inquiries;
        const qd = inqObj?.Questionnaire_Data && typeof inqObj.Questionnaire_Data === 'object' ? inqObj.Questionnaire_Data : {};
        const autoPay = qd._autopay;

        // Attempt Stripe Auto-Pay on due/overdue invoices when client saved card
        if (
          stripeMeta.enableStripe &&
          stripeMeta.enableAutoPay &&
          stripeMeta.stripeSecretKey &&
          autoPay?.enabled &&
          autoPay.customerId &&
          autoPay.paymentMethodId &&
          !qd?._invoice_meta?.[String(inv.Invoice_ID)]?.autoPayAttemptedToday?.[todayDateOnly]
        ) {
          const applyLate =
            billingDefaults.lateFeeEnabled &&
            billingDefaults.lateFeeAmount > 0 &&
            isInvoicePastGracePeriod(inv.Due_Date, billingDefaults.lateFeeGraceDays, inv.Status);

          const pricing = calculateInvoiceTotals({
            subtotal: Number(inv.Total_Amount) || 0,
            taxRatePct: billingDefaults.defaultTaxRatePct,
            lateFeeAmount: applyLate ? billingDefaults.lateFeeAmount : 0,
          });

          try {
            const pi = await chargeStripeOffSession({
              secretKey: stripeMeta.stripeSecretKey,
              amountCents: Math.round(pricing.grandTotal * 100),
              customerId: autoPay.customerId,
              paymentMethodId: autoPay.paymentMethodId,
              description: `Clover Auto-Pay — Invoice #${inv.Invoice_ID}`,
              metadata: {
                kind: 'invoice',
                userId: inv.user_id,
                inquiryId: String(inv.Inquiry_ID),
                invoiceId: String(inv.Invoice_ID),
              },
            });

            if (pi.status === 'succeeded') {
              await supabase.from('Invoices').update({ Status: 'Paid' }).eq('Invoice_ID', inv.Invoice_ID);
              const nextMeta = { ...(qd._invoice_meta || {}) };
              nextMeta[String(inv.Invoice_ID)] = {
                ...(nextMeta[String(inv.Invoice_ID)] || {}),
                paymentIntentId: pi.id,
                paidAt: new Date().toISOString(),
                amountPaid: pricing.grandTotal,
                autoPayCharged: true,
              };
              await supabase
                .from('Inquiries')
                .update({ Questionnaire_Data: { ...qd, _invoice_meta: nextMeta } })
                .eq('Inquiry_ID', inv.Inquiry_ID);
              await supabase.from('Notifications').insert({
                user_id: inv.user_id,
                Title: `Auto-Pay Succeeded — Invoice #${inv.Invoice_ID}`,
                Message: `Charged $${pricing.grandTotal.toFixed(2)} automatically to ${autoPay.brand || 'Card'} •••• ${autoPay.last4 || ''}.`,
                Link: '/dashboard/finance?tab=invoices',
                Is_Read: false,
              });
              autoPaidCount++;
              continue;
            }
          } catch (chargeErr: any) {
            const nextMeta = { ...(qd._invoice_meta || {}) };
            nextMeta[String(inv.Invoice_ID)] = {
              ...(nextMeta[String(inv.Invoice_ID)] || {}),
              autoPayAttemptedToday: { [todayDateOnly]: true },
              lastAutoPayError: chargeErr?.message || 'Charge declined',
            };
            await supabase
              .from('Inquiries')
              .update({ Questionnaire_Data: { ...qd, _invoice_meta: nextMeta } })
              .eq('Inquiry_ID', inv.Inquiry_ID);
            await supabase.from('Notifications').insert({
              user_id: inv.user_id,
              Title: `Auto-Pay Failed — Invoice #${inv.Invoice_ID}`,
              Message: chargeErr?.message || 'Saved card was declined during scheduled Auto-Pay.',
              Link: '/dashboard/finance?tab=invoices',
              Is_Read: false,
            });
          }
        }

        // Flag newly overdue invoices past Due_Date
        if (inv.Due_Date < todayDateOnly && (inv.Status === 'Sent' || inv.Status === 'Pending')) {
          await supabase
            .from('Invoices')
            .update({ Status: 'Overdue' })
            .eq('Invoice_ID', inv.Invoice_ID);
          await supabase.from('Notifications').insert({
            user_id: inv.user_id,
            Title: `Invoice #${inv.Invoice_ID} is Overdue`,
            Message: `Payment of $${Number(inv.Total_Amount || 0).toFixed(2)} was due on ${inv.Due_Date}.`,
            Link: '/dashboard/finance?tab=invoices',
            Is_Read: false,
          });
          overdueCount++;
        }
      }
    } catch (overdueErr) {
      console.error('Overdue/AutoPay invoice sweep warning:', overdueErr);
    }

    // Run Date-Relative Automations (e.g. 60d before wedding, 14d before due, 1yr anniversary)
    let dateAutomationsFired = 0;
    try {
      dateAutomationsFired = await runDateRelativeAutomations(
        supabase,
        isCronAuthorized ? undefined : authedUser?.id
      );
    } catch (dateErr) {
      console.error('Date-relative automations sweep warning:', dateErr);
    }

    if (!dueReminders || dueReminders.length === 0) {
      return NextResponse.json({
        success: true,
        overdueFlagged: overdueCount,
        autoPaidCount,
        dateAutomationsFired,
        message:
          autoPaidCount > 0 || overdueCount > 0 || dateAutomationsFired > 0
            ? `Auto-charged ${autoPaidCount}, flagged ${overdueCount} overdue, fired ${dateAutomationsFired} date-relative automations.`
            : 'No reminders due today.',
      });
    }

    // Since each reminder belongs to a specific user, we need their specific AppConfig to send the email/SMS
    // We'll fetch all unique user_ids from the due reminders and fetch their configs
    const userIds = [...new Set(dueReminders.map(r => r.user_id))];
    const { data: appConfigs, error: confError } = await supabase
      .from('AppConfig')
      .select('*')
      .in('user_id', userIds);

    if (confError) throw confError;

    const configMap = new Map();
    (appConfigs || []).forEach(c => configMap.set(c.user_id, c));

    let processedCount = 0;

    for (const reminder of dueReminders) {
      const config = configMap.get(reminder.user_id);
      if (!config) continue;

      const { Reminder_ID, Channel, Notes } = reminder as any;
      const Event_Date = (reminder as any).Inquiries?.Event_Date;
      const Contact_Name = (reminder as any).Inquiries?.Contacts?.Name;
      const Email = (reminder as any).Inquiries?.Contacts?.Email;
      const Phone = (reminder as any).Inquiries?.Contacts?.Phone;

      const firstName = (Contact_Name || 'there').split(' ')[0];
      const companyName = config.Company_Name || 'Clover';

      let emailSettings: any = {};
      try { emailSettings = JSON.parse(config.Email_Settings || '{}'); } catch { emailSettings = {}; }

      const reminderSettings = emailSettings.reminder || {
        subject: 'Friendly Reminder from [Company]',
        headerText: 'You have an upcoming event or follow-up.',
        greeting: 'Hello [Name],',
        body: 'This is a quick reminder regarding your upcoming event or outstanding items. We look forward to working with you soon!',
        ctaText: 'View Details',
        footerText: 'If you have any questions, please reply to this email.',
        accentColor: '#0d9488',
        smsText: 'Hi [Name]! Just a friendly reminder regarding your upcoming event with [Company]. Reply if you have questions!'
      };

      let emailTransporter = null;
      if (config.Email_User && config.Email_Pass) {
        emailTransporter = nodemailer.createTransport({
          service: 'gmail',
          auth: { user: config.Email_User, pass: config.Email_Pass }
        });
      }

      let twilioClient = null;
      if (config.Twilio_Account_SID && config.Twilio_Auth_Token && config.Twilio_Phone_Number) {
        twilioClient = twilio(config.Twilio_Account_SID, config.Twilio_Auth_Token);
      }

      let sentEmail = false;
      let sentSms = false;

      // Email
      if ((Channel === 'Email' || Channel === 'Both') && Email && emailTransporter) {
        const esSubject = (reminderSettings.subject || '').replace('[Company]', companyName).replace('[Name]', firstName);
        const esGreeting = (reminderSettings.greeting || '').replace('[Name]', firstName);
        const esBody = (reminderSettings.body || '').replace('[Name]', firstName).replace('[Company]', companyName);
        const innerHtml = `
          <div style="padding:20px;color:#333;">
            <p><strong>${esGreeting}</strong></p>
            <p>${esBody}</p>
            ${Event_Date ? `<p><strong>Event Date:</strong> ${Event_Date}</p>` : ''}
            ${Notes ? `<p><strong>Notes:</strong> ${Notes}</p>` : ''}
          </div>
        `;

        const emailHtml = wrapWithGlobalBranding(innerHtml, companyName, emailSettings.global, reminderSettings.accentColor, reminderSettings.headerText);

        try {
          await emailTransporter.sendMail({
            from: `"${companyName}" <${config.Email_User}>`,
            to: Email,
            subject: esSubject,
            html: emailHtml
          });
          sentEmail = true;
        } catch (e) {
          console.error(`Failed to send email to ${Email}: `, e);
        }
      }

      // SMS
      if ((Channel === 'SMS' || Channel === 'Both') && Phone && twilioClient) {
        const smsBody = (reminderSettings.smsText || 'Reminder from [Company]')
          .replace('[Name]', firstName)
          .replace('[Company]', companyName);

        try {
          await twilioClient.messages.create({
            body: smsBody,
            from: config.Twilio_Phone_Number,
            to: Phone.startsWith('+') ? Phone : '+1' + Phone.replace(/\D/g, '')
          });
          sentSms = true;
        } catch (e) {
          console.error(`Failed to send SMS to ${Phone}: `, e);
        }
      }

      if (sentEmail || sentSms || (!Email && !Phone)) {
        await supabase
          .from('Reminders')
          .update({ Is_Completed: 1, Sent_At: new Date().toISOString() })
          .eq('Reminder_ID', Reminder_ID);
        processedCount++;
      }
    }

    return NextResponse.json({
      success: true,
      overdueFlagged: overdueCount,
      autoPaidCount,
      dateAutomationsFired,
      message: `Processed ${processedCount} reminders.`,
    });
  } catch (error: any) {
    console.error('Process reminders API error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
