import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { wrapWithGlobalBranding } from '@/lib/email-renderer';
import { slugifyName } from '@/lib/slugify';
import { generatePortalPin, getPortalPinFromData, mergePortalPin } from '@/lib/portal-pin';
import { createPaidBookingInvoices } from '@/lib/booking-invoice';
import { SquareClient, SquareEnvironment } from 'square';
import { convertFromUsd, normalizeCurrencyCode } from '@/lib/currency';
import { getStudioFxRates } from '@/lib/fx-rates-server';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { checkRateLimit } from '@/lib/rate-limit';
import crypto from 'crypto';

const publicBookingSchema = z.object({
  userId: z.string().min(1).max(128).optional().nullable(),
  inquiryId: z.union([z.string(), z.number()]).optional().nullable(),
  contractId: z.union([z.string(), z.number()]).optional().nullable(),
  proposalId: z.union([z.string(), z.number()]).optional().nullable(),
  questionnaire: z.record(z.string(), z.any()).optional().default({}),
  pkg: z.record(z.string(), z.any()).optional().nullable(),
  addons: z.array(z.record(z.string(), z.any())).optional().default([]),
  signature: z.string().max(500_000).optional().nullable(),
  contractHtml: z.string().max(500_000).optional().nullable(),
  totalAmount: z.union([z.number(), z.string()]).optional().nullable(),
  depositAmount: z.union([z.number(), z.string()]).optional().nullable(),
  currency: z.string().max(8).optional().nullable(),
  paymentChoice: z.string().max(32).optional().nullable(),
  paymentMethod: z.string().max(64).optional().nullable(),
  _hp: z.string().optional().nullable(),
  receiptUrl: z.string().max(2048).optional().nullable(),
  squareToken: z.string().max(512).optional().nullable(),
});

export async function POST(req: NextRequest) {
  try {
    const rl = await checkRateLimit(req, {
      key: 'public-booking-submit',
      limit: 20,
      windowSeconds: 900,
    });
    if (!rl.allowed) {
      return NextResponse.json(
        { success: false, error: 'Too many booking attempts. Please try again later.' },
        { status: 429 }
      );
    }

    const rawJson = await req.json().catch(() => null);
    const parsed = publicBookingSchema.safeParse(rawJson);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid booking submission payload.' },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const {
      userId,
      inquiryId: rawIncomingInquiryId,
      contractId,
      proposalId,
      questionnaire,
      pkg,
      addons,
      signature,
      contractHtml,
      totalAmount: clientTotalAmount,
      depositAmount: clientDepositAmount,
      currency,
      paymentChoice,
      paymentMethod,
      _hp,
      receiptUrl,
      squareToken,
    } = parsed.data;

    // If a proposalId was passed, resolve its linked Inquiry_ID / Contact_ID cleanly
    let resolvedProposal: { Proposal_ID: number; Inquiry_ID?: number | null; Contact_ID?: number | null } | null = null;
    if (proposalId) {
      let pq = supabase.from('Proposals').select('Proposal_ID, Inquiry_ID, Contact_ID');
      if (/^\d+$/.test(String(proposalId))) pq = pq.eq('Proposal_ID', proposalId);
      else pq = pq.eq('Slug', String(proposalId));
      const { data: propRow } = await pq.maybeSingle();
      if (propRow) resolvedProposal = propRow;
    }
    const incomingInquiryId = rawIncomingInquiryId || resolvedProposal?.Inquiry_ID || null;

    // Honeypot check - silently ignore spam
    if (_hp) {
      console.log('Spam trapped via honeypot (Public Booking)');
      return NextResponse.json({ success: true });
    }

    if (!userId) {
      return NextResponse.json({ success: false, error: 'Missing userId' }, { status: 400 });
    }

    // 1. Fetch vendor AppConfig to get Square Access Token & branding
    const { data: appConfig } = await supabase
      .from('AppConfig')
      .select('Company_Name, Email_User, Email_Pass, Square_Access_Token, Square_App_Id, Email_Settings, Custom_Domain')
      .eq('user_id', userId)
      .single();

    // 1a. Compute authoritative server-side pricing (never trust client-supplied prices)
    let totalAmount = Math.max(0, Number(clientTotalAmount) || 0);
    let depositAmount = Math.max(0, Number(clientDepositAmount) || 0);

    try {
      const [{ data: bookingSettings }, { data: portraitSettings }] = await Promise.all([
        supabase
          .from('Booking_Settings')
          .select('Retainer_Type, Retainer_Amount, Addons')
          .eq('user_id', userId)
          .limit(1)
          .maybeSingle(),
        supabase
          .from('Portrait_Settings')
          .select('Retainer_Amount, Packages')
          .eq('user_id', userId)
          .limit(1)
          .maybeSingle(),
      ]);

      let verifiedTotal: number | null = null;
      let verifiedRetainer: number | null = null;

      if (resolvedProposal?.Proposal_ID) {
        const { data: fullProp } = await supabase
          .from('Proposals')
          .select('Total_Price, Custom_Package')
          .eq('Proposal_ID', resolvedProposal.Proposal_ID)
          .eq('user_id', userId)
          .maybeSingle();
        if (fullProp) {
          const propTotal = Number(fullProp.Total_Price || (fullProp.Custom_Package as any)?.price || 0);
          if (Number.isFinite(propTotal) && propTotal > 0) {
            verifiedTotal = propTotal;
          }
        }
      }

      if (verifiedTotal === null && pkg?.Package_ID) {
        const { data: dbPkg } = await supabase
          .from('Packages')
          .select('Price')
          .eq('Package_ID', pkg.Package_ID)
          .eq('user_id', userId)
          .maybeSingle();
        if (dbPkg && Number.isFinite(Number(dbPkg.Price))) {
          let sum = Number(dbPkg.Price);
          const dbAddons: any[] = Array.isArray(bookingSettings?.Addons) ? bookingSettings.Addons : [];
          if (Array.isArray(addons) && addons.length > 0 && dbAddons.length > 0) {
            for (const reqAddon of addons) {
              const matched = dbAddons.find(
                (a: any) =>
                  (reqAddon?.id && String(a?.id) === String(reqAddon.id)) ||
                  (reqAddon?.name && String(a?.name) === String(reqAddon.name))
              );
              if (matched && Number.isFinite(Number(matched.price))) {
                sum += Number(matched.price);
              }
            }
          }
          verifiedTotal = Math.round(sum * 100) / 100;
        }
      }

      if (verifiedTotal === null && pkg?.Name && Array.isArray(portraitSettings?.Packages)) {
        const matchedPortraitPkg = portraitSettings.Packages.find(
          (p: any) => String(p?.name || '').trim() === String(pkg.Name).trim()
        );
        if (matchedPortraitPkg && Number.isFinite(Number(matchedPortraitPkg.price))) {
          verifiedTotal = Number(matchedPortraitPkg.price);
          if (Number.isFinite(Number(portraitSettings?.Retainer_Amount))) {
            verifiedRetainer = Number(portraitSettings.Retainer_Amount);
          }
        }
      }

      if (verifiedTotal !== null && verifiedTotal > 0) {
        totalAmount = verifiedTotal;
        if (verifiedRetainer === null && bookingSettings) {
          const rType = String(bookingSettings.Retainer_Type || 'percent');
          const rAmt = Number(bookingSettings.Retainer_Amount ?? 50);
          verifiedRetainer =
            rType === 'fixed'
              ? Math.min(rAmt, verifiedTotal)
              : Math.round(((verifiedTotal * rAmt) / 100) * 100) / 100;
        }
        if (String(paymentChoice || '').toLowerCase() === 'full') {
          depositAmount = verifiedTotal;
        } else if (verifiedRetainer !== null && verifiedRetainer > 0) {
          depositAmount = verifiedRetainer;
        }
      }
    } catch (priceErr) {
      console.error('[Public Booking] Server-side price verification error:', priceErr);
    }

    // 1b. Process Square Payment if selected — require squareToken & verify COMPLETED status
    let squareChargeCompleted = false;
    if (paymentMethod === 'square') {
      if (!squareToken) {
        return NextResponse.json({ success: false, error: 'Missing Square payment token.' }, { status: 400 });
      }
      if (!appConfig?.Square_Access_Token) {
        return NextResponse.json({ success: false, error: 'Vendor has not configured Square payments properly.' }, { status: 400 });
      }

      try {
        const isSandbox =
          process.env.SQUARE_ENVIRONMENT === 'sandbox' ||
          String(appConfig.Square_App_Id || '').startsWith('sandbox-');
        const squareClient = new SquareClient({
          token: appConfig.Square_Access_Token,
          environment: isSandbox ? SquareEnvironment.Sandbox : SquareEnvironment.Production,
        });

        const chargeAmount =
          String(paymentChoice || '').toLowerCase() === 'full'
            ? Number(totalAmount || depositAmount || 0)
            : Number(depositAmount || totalAmount || 0);
        const { fx, config: currencyConfig } = await getStudioFxRates(supabase, userId);
        const chargeCurrency = currencyConfig.enabled
          ? normalizeCurrencyCode(currency)
          : 'USD';
        const convertedCharge = convertFromUsd(chargeAmount, chargeCurrency, fx);
        const amountInCents = Math.round(convertedCharge * 100);
        if (!Number.isFinite(amountInCents) || amountInCents <= 0) {
          return NextResponse.json({ success: false, error: 'Invalid payment amount.' }, { status: 400 });
        }

        const paymentRes = await squareClient.payments.create({
          sourceId: squareToken,
          idempotencyKey: crypto.randomUUID(),
          amountMoney: {
            amount: BigInt(amountInCents),
            currency: chargeCurrency,
          },
          note: `Booking retainer for ${pkg?.Name || 'Session'}${
            chargeCurrency !== 'USD' ? ` (${chargeCurrency} @ ${fx.rates[chargeCurrency]})` : ''
          }`,
        });

        if (paymentRes.payment?.status !== 'COMPLETED') {
          return NextResponse.json(
            { success: false, error: `Square payment did not complete (status: ${paymentRes.payment?.status || 'unknown'}).` },
            { status: 400 }
          );
        }
        squareChargeCompleted = true;
      } catch (err: any) {
        console.error('Square Payment Error:', err);
        let msg = 'Payment failed.';
        if (err.errors && err.errors.length > 0) {
          msg = err.errors[0].detail || err.errors[0].code;
        }
        return NextResponse.json({ success: false, error: msg }, { status: 400 });
      }
    }

    const today = new Date().toISOString().split('T')[0];
    
    const clientName = questionnaire['Full Name'] || questionnaire['Name'] || questionnaire.name || 'Client';
    const clientEmail = questionnaire['Email'] || questionnaire['Email Address'] || questionnaire.email || '';
    const phone = questionnaire['Phone'] || questionnaire['Phone Number'] || '';
    const eventDate = questionnaire['Event Date'] || questionnaire.eventDate || null;
    const serviceType = pkg?.Name || 'General Services';

    let finalInquiryId: number | null = null;
    let portalPin: string = generatePortalPin();

    if (contractId) {
      // PROPOSAL FLOW: Contract already exists.
      // 1. Update the Contract
      const { error: contractUpdateError } = await supabase
        .from('Contracts')
        .update({
          Status: 'Signed',
          Signed_Date: today,
          Client_Signature: signature,
          Contract_Text: contractHtml || undefined,
          Type: 'Contract'
        })
        .eq('Contract_ID', contractId);

      if (contractUpdateError) throw contractUpdateError;

      // 2. Fetch the associated Inquiry_ID
      const { data: contractData } = await supabase
        .from('Contracts')
        .select('Inquiry_ID')
        .eq('Contract_ID', contractId)
        .single();

      finalInquiryId = contractData?.Inquiry_ID;

      // 3. Update Inquiry Pipeline Stage, Event Date, and Questionnaire Data (with unique Portal PIN)
      if (finalInquiryId) {
        const { data: inq } = await supabase
          .from('Inquiries')
          .select('Contact_ID, Questionnaire_Data')
          .eq('Inquiry_ID', finalInquiryId)
          .single();

        portalPin = getPortalPinFromData(inq?.Questionnaire_Data) || portalPin;
        const mergedQuestionnaire = mergePortalPin(
          { ...(inq?.Questionnaire_Data || {}), ...(questionnaire || {}) },
          portalPin
        );

        await supabase
          .from('Inquiries')
          .update({
            Pipeline_Stage: 'Booked',
            Event_Date: eventDate || undefined,
            Estimated_Value: totalAmount || undefined,
            Questionnaire_Data: mergedQuestionnaire
          })
          .eq('Inquiry_ID', finalInquiryId);

        if (inq?.Contact_ID) {
          await supabase
            .from('Contacts')
            .update({
              Name: clientName,
              Email: clientEmail,
              Phone: phone || undefined,
              Package_ID: (pkg?.Package_ID && pkg.Package_ID !== 'custom') ? pkg.Package_ID : (pkg?.id && pkg.id !== 'custom' ? pkg.id : null),
              Status: 'Client'
            })
            .eq('Contact_ID', inq.Contact_ID);
        }
      }

    } else if (incomingInquiryId) {
      // PORTRAIT FUNNEL FLOW: Inquiry already exists
      finalInquiryId = Number(incomingInquiryId);
      const { data: existingInq } = await supabase
        .from('Inquiries')
        .select('Contact_ID, Questionnaire_Data')
        .eq('Inquiry_ID', finalInquiryId)
        .single();

      portalPin = getPortalPinFromData(existingInq?.Questionnaire_Data) || portalPin;
      const mergedQuestionnaire = mergePortalPin(
        { ...(existingInq?.Questionnaire_Data || {}), ...(questionnaire || {}) },
        portalPin
      );

      await supabase
        .from('Inquiries')
        .update({
          Pipeline_Stage: 'Booked',
          Event_Date: eventDate || undefined,
          Estimated_Value: totalAmount || undefined,
          Questionnaire_Data: mergedQuestionnaire
        })
        .eq('Inquiry_ID', finalInquiryId);

      if (existingInq?.Contact_ID) {
        await supabase
          .from('Contacts')
          .update({ Status: 'Client' })
          .eq('Contact_ID', existingInq.Contact_ID);
      }

      const { error: contractInsertError } = await supabase
        .from('Contracts')
        .insert({
          user_id: userId,
          Inquiry_ID: finalInquiryId,
          Contract_Title: `${serviceType} Agreement`,
          Contract_Text: contractHtml || '',
          Status: 'Signed',
          Signed_Date: today,
          Client_Signature: signature,
          Type: 'Contract'
        });
      if (contractInsertError) throw contractInsertError;

    } else {
      // COLD LEAD FLOW: Direct booking from public link without a pre-existing contract.
      // 1. Get or Create Contact
      let contactId;
      const { data: existingContact } = await supabase
        .from('Contacts')
        .select('Contact_ID')
        .eq('Email', clientEmail)
        .eq('user_id', userId)
        .single();

      if (existingContact) {
        contactId = existingContact.Contact_ID;
        await supabase.from('Contacts').update({ Status: 'Client' }).eq('Contact_ID', contactId);
      } else {
        const { data: newContact, error: contactError } = await supabase
          .from('Contacts')
          .insert({
            user_id: userId,
            Name: clientName,
            Email: clientEmail,
            Phone: phone,
            Lead_Source: 'Booking Funnel',
            Package_ID: (pkg?.Package_ID && pkg.Package_ID !== 'custom') ? pkg.Package_ID : (pkg?.id && pkg.id !== 'custom' ? pkg.id : null),
            Status: 'Client'
          })
          .select()
          .single();
        if (contactError) throw contactError;
        contactId = newContact.Contact_ID;
      }

      // 2. Create Inquiry with unique Portal PIN
      const { data: inquiry, error: inquiryError } = await supabase
        .from('Inquiries')
        .insert({
          user_id: userId,
          Contact_ID: contactId,
          Service_Type: serviceType,
          Event_Date: eventDate,
          Estimated_Value: totalAmount,
          Pipeline_Stage: 'Booked',
          Questionnaire_Data: mergePortalPin(questionnaire, portalPin)
        })
        .select()
        .single();
      if (inquiryError) throw inquiryError;
      finalInquiryId = inquiry.Inquiry_ID;

      // 3. Create Contract
      const { error: contractInsertError } = await supabase
        .from('Contracts')
        .insert({
          user_id: userId,
          Inquiry_ID: finalInquiryId,
          Contract_Title: `${serviceType} Agreement`,
          Contract_Text: contractHtml || '',
          Status: 'Signed',
          Signed_Date: today,
          Client_Signature: signature,
          Type: 'Contract'
        });
      if (contractInsertError) throw contractInsertError;
    }

    // Ensure custom proposal is marked Accepted & linked to finalInquiryId
    if (resolvedProposal?.Proposal_ID) {
      await supabase
        .from('Proposals')
        .update({
          Status: 'Accepted',
          Accepted_At: new Date().toISOString(),
          ...(finalInquiryId && !resolvedProposal.Inquiry_ID ? { Inquiry_ID: finalInquiryId } : {}),
        })
        .eq('Proposal_ID', resolvedProposal.Proposal_ID);
    }

    // CREATE PAID INVOICE(S) BASED ON DEPOSIT VS FULL SELECTION
    if (finalInquiryId) {
      const lineItems: { description: string; quantity: number; price: number }[] = [];
      if (pkg) {
        lineItems.push({
          description: pkg.Name || serviceType,
          quantity: 1,
          price: Number(pkg.Price) || 0,
        });
      }
      if (Array.isArray(addons) && addons.length > 0) {
        addons.forEach((a: any) => {
          lineItems.push({
            description: a.name || 'Add-On',
            quantity: 1,
            price: Number(a.price) || 0,
          });
        });
      }

      await createPaidBookingInvoices({
        supabase,
        userId,
        inquiryId: finalInquiryId,
        serviceName: serviceType,
        lineItems,
        totalAmount: Number(totalAmount) || 0,
        depositAmount: Number(depositAmount) || 0,
        paymentChoice,
        issueDate: today,
        eventDate,
        receiptUrl: receiptUrl || null,
      });
    }

    // Build Portal Link now so it can be embedded in client confirmation emails
    const host = req.headers.get('host') || '';
    const protocol = host.includes('localhost') ? 'http' : 'https';
    const customDomain = appConfig?.Custom_Domain?.replace(/^https?:\/\//i, '').trim();
    const baseUrl = customDomain ? `https://${customDomain}` : (host ? `${protocol}://${host}` : '');
    let resolvedClientName = clientName;
    let resolvedClientEmail = clientEmail;

    if (finalInquiryId && (!resolvedClientEmail || resolvedClientName === 'Client')) {
      const { data: inqContact } = await supabase
        .from('Inquiries')
        .select('Contacts ( Name, Email )')
        .eq('Inquiry_ID', finalInquiryId)
        .single();
      const cObj = Array.isArray((inqContact as any)?.Contacts)
        ? (inqContact as any).Contacts[0]
        : (inqContact as any)?.Contacts;
      if (cObj?.Name) resolvedClientName = cObj.Name;
      if (cObj?.Email) resolvedClientEmail = cObj.Email;
    }

    const slug = slugifyName(resolvedClientName);
    const portalLink = finalInquiryId ? `${baseUrl}/portal/${slug}-${finalInquiryId}` : null;

    const portalAccessHtml = portalLink ? `
      <div style="margin: 24px 0; padding: 20px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; text-align: center;">
        <p style="margin: 0 0 6px; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.1em; color: #64748b;">Your Private Client Portal PIN</p>
        <p style="margin: 0 0 16px; font-size: 30px; font-weight: 800; letter-spacing: 0.25em; color: #0f172a;">${portalPin}</p>
        <a href="${portalLink}" style="display: inline-block; padding: 12px 24px; background: #0f172a; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: 700; font-size: 14px;">Access Client Portal</a>
        <p style="margin: 12px 0 0; font-size: 12px; color: #64748b;">Keep this 6-digit PIN safe — you&apos;ll need it whenever you open your portal link.</p>
      </div>
    ` : '';

    // AUTOMATION HOOK & PORTAL ACCESS EMAIL
    try {
      if (finalInquiryId) {
        const { data: inquiryDetails } = await supabase
          .from('Inquiries')
          .select('Contact_ID')
          .eq('Inquiry_ID', finalInquiryId)
          .single();

        let sentClientEmailViaAutomation = false;

        if (inquiryDetails?.Contact_ID) {
          const { data: automations } = await supabase
            .from('Automations')
            .select('Action, Template_ID')
            .eq('user_id', userId)
            .eq('Trigger_Event', 'contract_signed')
            .eq('Is_Active', true);

          if (automations && automations.length > 0) {
            const emailAuto = automations.find(a => a.Action === 'send_email');
            if (emailAuto && emailAuto.Template_ID) {
              const [{ data: tpl }, { data: contactRow }, { data: config }] = await Promise.all([
                supabase.from('EmailTemplates').select('Subject, Body').eq('Template_ID', emailAuto.Template_ID).eq('user_id', userId).single(),
                supabase.from('Contacts').select('Name, Email').eq('Contact_ID', inquiryDetails.Contact_ID).eq('user_id', userId).single(),
                supabase.from('AppConfig').select('Email_User, Email_Pass, Company_Name, Email_Settings').eq('user_id', userId).single()
              ]);

              if (tpl && contactRow && config?.Email_User && config?.Email_Pass) {
                const nodemailer = require('nodemailer');
                const transporter = nodemailer.createTransport({ service: 'gmail', auth: { user: config.Email_User, pass: config.Email_Pass } });
                const fName = contactRow.Name.split(' ')[0];
                const companyName = config.Company_Name || 'Clover';
                
                let emailSettings: any = {};
                try { emailSettings = JSON.parse(config.Email_Settings || '{}'); } catch { emailSettings = {}; }

                const hasPinPlaceholder = /\[Portal PIN\]|\{Portal PIN\}/i.test(tpl.Body);
                const parsedBody = tpl.Body
                  .replace(/\[Name\]|\{Name\}/gi, fName)
                  .replace(/\[Client Name\]|\{Client Name\}/gi, contactRow.Name)
                  .replace(/\[Portal Link\]|\{Portal Link\}/gi, portalLink || '')
                  .replace(/\[Portal PIN\]|\{Portal PIN\}/gi, portalPin)
                  .replace(/\n/g, '<br/>');
                const parsedSubject = tpl.Subject
                  .replace(/\[Name\]|\{Name\}/gi, fName)
                  .replace(/\[Client Name\]|\{Client Name\}/gi, contactRow.Name);
                
                const clientInnerHtml = `
                  <div style="font-size: 16px; line-height: 1.6;">${parsedBody}</div>
                  ${hasPinPlaceholder ? '' : portalAccessHtml}
                `;
                const clientEmailHtml = wrapWithGlobalBranding(clientInnerHtml, companyName, emailSettings.global, undefined, parsedSubject);

                await transporter.sendMail({
                  from: `"${companyName}" <${config.Email_User}>`,
                  to: contactRow.Email,
                  subject: parsedSubject,
                  html: clientEmailHtml
                });
                sentClientEmailViaAutomation = true;

                // Notify the CRM Owner (Vendor)
                const vendorInnerHtml = `
                  <h2 style="color: #0d9488; margin-top: 0;">New Booking Received!</h2>
                  <p style="font-size: 16px;">Great news! <strong>${contactRow.Name}</strong> just completed their booking proposal.</p>
                  <div style="background: #f8fafc; padding: 16px; border-radius: 8px; border: 1px solid #e2e8f0; margin: 20px 0;">
                    <p style="margin: 0 0 8px;"><strong>Service:</strong> ${serviceType}</p>
                    <p style="margin: 0 0 8px;"><strong>Total Value:</strong> $${totalAmount}</p>
                    <p style="margin: 0 0 8px;"><strong>Date:</strong> ${eventDate || 'Not specified'}</p>
                    <p style="margin: 0;"><strong>Client Portal PIN:</strong> ${portalPin}</p>
                  </div>
                  <p>The client has successfully signed the contract. You can view their full questionnaire answers and the signed contract in your CRM dashboard.</p>
                `;
                const vendorEmailHtml = wrapWithGlobalBranding(vendorInnerHtml, companyName, emailSettings.global, undefined, 'New Booking Received');

                await transporter.sendMail({
                  from: `"${companyName} CRM" <${config.Email_User}>`,
                  to: config.Email_User,
                  subject: `New Booking/Signed Proposal: ${contactRow.Name}`,
                  html: vendorEmailHtml
                });
              }
            }
          }
        }

        // Fallback confirmation email with Portal Link + Unique PIN if no automation template sent it
        if (!sentClientEmailViaAutomation && resolvedClientEmail && appConfig?.Email_User && appConfig?.Email_Pass && portalLink) {
          const nodemailer = require('nodemailer');
          const transporter = nodemailer.createTransport({
            service: 'gmail',
            auth: { user: appConfig.Email_User, pass: appConfig.Email_Pass }
          });
          const companyName = appConfig.Company_Name || 'Your Studio';
          let emailSettings: any = {};
          try { emailSettings = JSON.parse(appConfig.Email_Settings || '{}'); } catch { emailSettings = {}; }
          const first = resolvedClientName.split(' ')[0] || 'there';
          const fallbackInnerHtml = `
            <h2 style="color: #0f172a; margin-top: 0;">Booking Confirmed!</h2>
            <p style="font-size: 15px; line-height: 1.6; color: #334155;">Hi ${first}, thank you for completing your booking for <strong>${serviceType}</strong>. Your private Client Portal is now ready.</p>
            ${portalAccessHtml}
          `;
          const fallbackHtml = wrapWithGlobalBranding(fallbackInnerHtml, companyName, emailSettings.global, undefined, 'Your Private Client Portal Access');
          await transporter.sendMail({
            from: `"${companyName}" <${appConfig.Email_User}>`,
            to: resolvedClientEmail,
            subject: `Booking Confirmed & Your Client Portal PIN — ${companyName}`,
            html: fallbackHtml
          });
        }
      }
    } catch (e) {
      console.error('Automation error:', e);
    }

    return NextResponse.json({ success: true, portalLink, portalPin: finalInquiryId ? portalPin : null });
  } catch (error: unknown) {
    console.error('Public booking submit error:', error);
    return NextResponse.json({ success: false, error: 'Unable to submit booking.' }, { status: 500 });
  }
}
