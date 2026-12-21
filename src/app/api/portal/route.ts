export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { createClient as createServerClient } from '@/utils/supabase/server';
import { SquareClient, SquareEnvironment } from 'square';
import { convertFromUsd, normalizeCurrencyCode } from '@/lib/currency';
import { getStudioFxRates } from '@/lib/fx-rates-server';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { checkRateLimit } from '@/lib/rate-limit';
import crypto from 'crypto';
import {
  ensurePortalPin,
  getPortalPinFromData,
  mergePortalPin,
  stripInternalQuestionnaireKeys,
  verifyPortalPin,
} from '@/lib/portal-pin';
import { parseEmailSettingsJson } from '@/lib/app-config-meta';
import {
  calculateInvoiceTotals,
  findValidPromoCode,
  isInvoicePastGracePeriod,
  normalizeBillingDefaults,
} from '@/lib/invoice-pricing';

export async function GET(req: NextRequest) {
  try {
    const rl = await checkRateLimit(req, {
      key: 'portal-get',
      limit: 60,
      windowSeconds: 300,
    });
    if (!rl.allowed) {
      return NextResponse.json(
        { success: false, error: 'Too many requests. Please wait a few minutes and try again.' },
        { status: 429 }
      );
    }

    const supabase = getSupabaseAdmin();
    const { searchParams } = new URL(req.url);
    const inquiryId = searchParams.get('inquiryId');

    if (!inquiryId) {
      return NextResponse.json({ success: false, error: 'Missing inquiryId' }, { status: 400 });
    }

    let cleanInquiryId = inquiryId;
    if (cleanInquiryId.includes('-')) {
      const parts = cleanInquiryId.split('-');
      cleanInquiryId = parts[parts.length - 1];
    }
    const parsedInquiryId = parseInt(cleanInquiryId);
    if (isNaN(parsedInquiryId)) {
      return NextResponse.json({ success: false, error: 'Invalid inquiryId' }, { status: 400 });
    }

    // 1. Fetch Inquiry details
    const { data: inquiry, error: inquiryError } = await supabase
      .from('Inquiries')
      .select(`
        user_id,
        Contact_ID,
        Service_Type,
        Event_Date,
        Pipeline_Stage,
        Estimated_Value,
        Questionnaire_Data,
        Contacts ( Name, Email, Phone )
      `)
      .eq('Inquiry_ID', parsedInquiryId)
      .single();

    if (inquiryError || !inquiry) {
      return NextResponse.json({ success: false, error: 'Portal not found or invalid link.' }, { status: 404 });
    }

    const userId = inquiry.user_id;

    // Fetch minimal Vendor Branding first (safe to show on the PIN lock screen)
    const { data: config } = await supabase
      .from('AppConfig')
      .select('Company_Name, Business_Logo, Brand_Color, Paypal_Client_Id, Enable_Paypal, Enable_Square, Square_App_Id, Square_Location_Id, Email_Settings')
      .eq('user_id', userId)
      .single();

    // Ensure this inquiry has a unique 6-digit portal PIN and verify server-side
    const expectedPin = await ensurePortalPin(supabase, parsedInquiryId);
    const providedPin = req.headers.get('x-portal-pin') || '';

    let isStudioPreview = false;
    if (!verifyPortalPin(providedPin, expectedPin)) {
      try {
        const authSupabase = await createServerClient();
        const {
          data: { user },
        } = await authSupabase.auth.getUser();
        if (user?.id && user.id === userId) {
          isStudioPreview = true;
        }
      } catch {
        // Ignore session errors for public visitors
      }
    }

    if (!isStudioPreview && !verifyPortalPin(providedPin, expectedPin)) {
      return NextResponse.json({
        success: true,
        locked: true,
        invalidPin: Boolean(providedPin.trim()),
        preview: {
          companyName: config?.Company_Name || 'Client Portal',
          businessLogo: config?.Business_Logo || null,
          brandColor: config?.Brand_Color || '#0f766e',
          serviceType: inquiry.Service_Type || 'Project Portal',
        },
      });
    }

    // 2. Fetch Contracts linked to Inquiry
    const { data: contracts } = await supabase
      .from('Contracts')
      .select('Contract_ID, Contract_Title, Status, Sign_Token, Sent_Date, Signed_Date, Type, Contract_Text, Provider_Signature, Client_Signature')
      .eq('Inquiry_ID', parsedInquiryId)
      .order('Contract_ID', { ascending: false });

    // 3. Fetch Invoices linked to Inquiry
    const { data: invoices } = await supabase
      .from('Invoices')
      .select(`
        Invoice_ID, Issue_Date, Due_Date, Status, Total_Amount,
        Invoice_Items ( Item_ID, Description, Quantity, Price )
      `)
      .eq('Inquiry_ID', parsedInquiryId)
      .order('Issue_Date', { ascending: false });

    // 4. Fetch Deliverables linked to Inquiry
    const { data: deliverables } = await supabase
      .from('Deliverables')
      .select('Deliverable_ID, Title, Link_URL, Description, Added_Date, Client_Status, Client_Notes')
      .eq('Inquiry_ID', parsedInquiryId)
      .order('Added_Date', { ascending: false });

    // 5. Fetch Communications (Messages) linked to Inquiry
    const { data: communications } = await supabase
      .from('Communications')
      .select('Comm_ID, Last_Contact_Date, Last_Contact_By, Message, Proposal_Link')
      .eq('Inquiry_ID', parsedInquiryId)
      .order('Last_Contact_Date', { ascending: true });

    // 6. Fetch Uploaded Documents
    const { data: uploadedDocs } = await supabase
      .from('Contact_Documents')
      .select('Document_ID, Title, Type, File_Data, Upload_Date')
      .eq('Contact_ID', inquiry.Contact_ID)
      .order('Upload_Date', { ascending: false });

    const emailMeta = parseEmailSettingsJson(config?.Email_Settings);
    const stripeMeta = emailMeta._stripe_config || {};
    const billingDefaults = normalizeBillingDefaults(emailMeta._billing_defaults);
    const autoPayMeta = inquiry.Questionnaire_Data?._autopay;

    return NextResponse.json({
      success: true,
      locked: false,
      isStudioPreview,
      studioPortalPin: isStudioPreview ? expectedPin : undefined,
      portal: {
        vendor: {
          id: inquiry.user_id,
          companyName: config?.Company_Name || 'Your Photographer',
          businessLogo: config?.Business_Logo || null,
          brandColor: config?.Brand_Color || '#111827',
          paypalClientId: config?.Paypal_Client_Id || '',
          enablePaypal: config?.Enable_Paypal ?? true,
          enableSquare: config?.Enable_Square ?? false,
          squareAppId: config?.Square_App_Id || '',
          squareLocationId: config?.Square_Location_Id || '',
          enableStripe: Boolean(stripeMeta.enableStripe && stripeMeta.stripeSecretKey),
          enableAutoPay: Boolean(stripeMeta.enableStripe && stripeMeta.stripeSecretKey && stripeMeta.enableAutoPay),
          billingDefaults: {
            defaultTaxRatePct: billingDefaults.defaultTaxRatePct,
            enableTips: billingDefaults.enableTips,
            lateFeeEnabled: billingDefaults.lateFeeEnabled,
            lateFeeAmount: billingDefaults.lateFeeAmount,
            lateFeeGraceDays: billingDefaults.lateFeeGraceDays,
            hasPromoCodes: billingDefaults.promoCodes.some((p) => p.active !== false),
          },
        },
        client: {
          name: Array.isArray((inquiry as any).Contacts) ? (inquiry as any).Contacts[0]?.Name : (inquiry as any).Contacts?.Name,
          email: Array.isArray((inquiry as any).Contacts) ? (inquiry as any).Contacts[0]?.Email : (inquiry as any).Contacts?.Email,
          phone: Array.isArray((inquiry as any).Contacts) ? (inquiry as any).Contacts[0]?.Phone : (inquiry as any).Contacts?.Phone,
        },
        event: {
          serviceType: inquiry.Service_Type,
          eventDate: inquiry.Event_Date,
          stage: inquiry.Pipeline_Stage,
          estimatedValue: inquiry.Estimated_Value,
          questionnaireData: stripInternalQuestionnaireKeys(inquiry.Questionnaire_Data),
          deliverableMilestones: inquiry.Questionnaire_Data?.Deliverable_Milestones || null,
          weddingTimeline: Array.isArray(inquiry.Questionnaire_Data?._wedding_timeline)
            ? inquiry.Questionnaire_Data._wedding_timeline
            : [],
          shotList: Array.isArray(inquiry.Questionnaire_Data?._shot_list)
            ? inquiry.Questionnaire_Data._shot_list
            : [],
          paymentSchedule: inquiry.Questionnaire_Data?._payment_schedule || null,
          clientFiles: Array.isArray(inquiry.Questionnaire_Data?._client_files)
            ? inquiry.Questionnaire_Data._client_files
            : [],
          autoPay: autoPayMeta?.enabled
            ? {
                enabled: true,
                brand: autoPayMeta.brand || 'Card',
                last4: autoPayMeta.last4 || '••••',
              }
            : null,
        },
        contracts: contracts || [],
        invoices: invoices || [],
        deliverables: deliverables || [],
        communications: communications || [],
        uploadedDocs: uploadedDocs || []
      }
    });

  } catch (error: unknown) {
    console.error('Portal API GET Error:', error);
    return NextResponse.json({ success: false, error: 'Unable to load portal data.' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const rl = await checkRateLimit(req, {
      key: 'portal-post',
      limit: 30,
      windowSeconds: 300,
    });
    if (!rl.allowed) {
      return NextResponse.json(
        { success: false, error: 'Too many requests. Please wait a few minutes and try again.' },
        { status: 429 }
      );
    }

    const supabase = getSupabaseAdmin();
    const body = await req.json();
    const { action, inquiryId, payload } = body;

    if (!inquiryId || !action) {
      return NextResponse.json({ success: false, error: 'Missing inquiryId or action' }, { status: 400 });
    }

    let cleanInquiryId = String(inquiryId);
    if (cleanInquiryId.includes('-')) {
      const parts = cleanInquiryId.split('-');
      cleanInquiryId = parts[parts.length - 1];
    }
    const parsedInquiryId = parseInt(cleanInquiryId);
    if (isNaN(parsedInquiryId)) {
      return NextResponse.json({ success: false, error: 'Invalid inquiryId' }, { status: 400 });
    }

    // First fetch the inquiry to get user_id and verify portal PIN
    const { data: inquiry, error: inqErr } = await supabase
      .from('Inquiries')
      .select('user_id, Questionnaire_Data')
      .eq('Inquiry_ID', parsedInquiryId)
      .single();
    if (inqErr || !inquiry) return NextResponse.json({ success: false, error: 'Invalid portal link' }, { status: 404 });

    const expectedPin = await ensurePortalPin(supabase, parsedInquiryId);
    const providedPin = req.headers.get('x-portal-pin') || body.pin || '';
    let isStudioOwner = false;
    if (!verifyPortalPin(providedPin, expectedPin)) {
      try {
        const authSupabase = await createServerClient();
        const {
          data: { user },
        } = await authSupabase.auth.getUser();
        if (user?.id && user.id === inquiry.user_id) {
          isStudioOwner = true;
        }
      } catch {
        // Ignore session errors
      }
      if (!isStudioOwner) {
        return NextResponse.json({ success: false, error: 'Invalid or missing portal PIN' }, { status: 401 });
      }
    }

    if (action === 'send_message') {
      const { message, clientName } = payload;
      const { error } = await supabase.from('Communications').insert({
        user_id: inquiry.user_id,
        Inquiry_ID: parsedInquiryId,
        Last_Contact_Date: new Date().toISOString(),
        Last_Contact_By: clientName || 'Client',
        Message: message,
        Proposal_Link: ""
      });
      if (error) throw error;
      return NextResponse.json({ success: true });
    }

    if (action === 'save_questionnaire') {
      const { questionnaireData } = payload;
      // Preserve _portalPin and internal keys when updating questionnaire answers
      const existingData =
        inquiry.Questionnaire_Data && typeof inquiry.Questionnaire_Data === 'object'
          ? inquiry.Questionnaire_Data
          : {};
      const preservedInternal: Record<string, any> = {};
      for (const [k, v] of Object.entries(existingData)) {
        if (k.startsWith('_') || k === 'Deliverable_Milestones') {
          preservedInternal[k] = v;
        }
      }
      const merged = mergePortalPin(
        {
          ...preservedInternal,
          ...(questionnaireData && typeof questionnaireData === 'object' ? questionnaireData : {}),
        },
        expectedPin
      );
      const { error } = await supabase.from('Inquiries').update({
        Questionnaire_Data: merged
      }).eq('Inquiry_ID', parsedInquiryId);
      if (error) throw error;
      return NextResponse.json({ success: true });
    }

    if (action === 'save_planning') {
      const { weddingTimeline, shotList, clientName } = payload || {};
      const existingData =
        inquiry.Questionnaire_Data && typeof inquiry.Questionnaire_Data === 'object'
          ? inquiry.Questionnaire_Data
          : {};
      const merged = mergePortalPin(
        {
          ...existingData,
          _wedding_timeline: Array.isArray(weddingTimeline) ? weddingTimeline : [],
          _shot_list: Array.isArray(shotList) ? shotList : [],
        },
        expectedPin
      );
      const { error } = await supabase
        .from('Inquiries')
        .update({ Questionnaire_Data: merged })
        .eq('Inquiry_ID', parsedInquiryId);
      if (error) throw error;

      // Notify studio owner of timeline/shot-list update
      try {
        await supabase.from('Notifications').insert({
          user_id: inquiry.user_id,
          Title: `Timeline & Shot List Updated`,
          Message: `${clientName || 'Your client'} updated their shoot-day timeline (${Array.isArray(weddingTimeline) ? weddingTimeline.length : 0} blocks) and shot list (${Array.isArray(shotList) ? shotList.length : 0} shots).`,
          Link: `/dashboard/pipeline`,
          Is_Read: false,
        });
      } catch {
        // non-blocking
      }

      return NextResponse.json({ success: true });
    }

    if (action === 'validate_promo') {
      const { invoiceId, promoCode, tipAmount } = payload || {};
      const { data: invoiceRow } = await supabase
        .from('Invoices')
        .select('Invoice_ID, Total_Amount, Due_Date, Status')
        .eq('Invoice_ID', invoiceId)
        .eq('Inquiry_ID', parsedInquiryId)
        .maybeSingle();

      if (!invoiceRow) {
        return NextResponse.json({ success: false, error: 'Invoice not found' }, { status: 404 });
      }

      const { data: cfg } = await supabase
        .from('AppConfig')
        .select('Email_Settings')
        .eq('user_id', inquiry.user_id)
        .maybeSingle();
      const billingDefaults = normalizeBillingDefaults(
        parseEmailSettingsJson(cfg?.Email_Settings)._billing_defaults
      );
      const validPromo = findValidPromoCode(promoCode, billingDefaults.promoCodes);
      if (!validPromo) {
        return NextResponse.json({ success: false, error: 'Invalid or expired promo code.' }, { status: 400 });
      }

      const applyLateFee =
        billingDefaults.lateFeeEnabled &&
        billingDefaults.lateFeeAmount > 0 &&
        isInvoicePastGracePeriod(invoiceRow.Due_Date, billingDefaults.lateFeeGraceDays, invoiceRow.Status);

      const pricing = calculateInvoiceTotals({
        subtotal: Number(invoiceRow.Total_Amount) || 0,
        taxRatePct: billingDefaults.defaultTaxRatePct,
        tipAmount: billingDefaults.enableTips ? Number(tipAmount) || 0 : 0,
        promoCode: validPromo.code,
        availablePromoCodes: billingDefaults.promoCodes,
        lateFeeAmount: applyLateFee ? billingDefaults.lateFeeAmount : 0,
      });

      return NextResponse.json({ success: true, promo: validPromo, pricing });
    }

    if (action === 'pay_invoice_square') {
      const { invoiceId, squareToken } = payload || {};
      if (!invoiceId || !squareToken) {
        return NextResponse.json({ success: false, error: 'Missing invoiceId or payment token' }, { status: 400 });
      }

      const { data: invoiceRow, error: invErr } = await supabase
        .from('Invoices')
        .select('Invoice_ID, Total_Amount, Status')
        .eq('Invoice_ID', invoiceId)
        .eq('Inquiry_ID', parsedInquiryId)
        .single();

      if (invErr || !invoiceRow) {
        return NextResponse.json({ success: false, error: 'Invalid invoice or unauthorized' }, { status: 403 });
      }
      if (invoiceRow.Status === 'Paid') {
        return NextResponse.json({ success: true, alreadyPaid: true });
      }

      const { data: appConfig } = await supabase
        .from('AppConfig')
        .select('Square_Access_Token, Square_App_Id')
        .eq('user_id', inquiry.user_id)
        .single();

      if (!appConfig?.Square_Access_Token) {
        return NextResponse.json({ success: false, error: 'Square payments are not configured by this studio.' }, { status: 400 });
      }

      const isSandbox =
        process.env.SQUARE_ENVIRONMENT === 'sandbox' ||
        String(appConfig.Square_App_Id || '').startsWith('sandbox-');
      const squareClient = new SquareClient({
        token: appConfig.Square_Access_Token,
        environment: isSandbox ? SquareEnvironment.Sandbox : SquareEnvironment.Production,
      });

      const { fx, config: currencyConfig } = await getStudioFxRates(supabase, inquiry.user_id);
      const chargeCurrency = currencyConfig.enabled
        ? normalizeCurrencyCode(payload?.currency)
        : 'USD';
      const convertedAmount = convertFromUsd(Number(invoiceRow.Total_Amount), chargeCurrency, fx);
      const amountInCents = Math.round(convertedAmount * 100);
      if (!Number.isFinite(amountInCents) || amountInCents <= 0) {
        return NextResponse.json({ success: false, error: 'Invalid invoice amount' }, { status: 400 });
      }

      const paymentRes = await squareClient.payments.create({
        sourceId: squareToken,
        idempotencyKey: crypto.randomUUID(),
        amountMoney: { amount: BigInt(amountInCents), currency: chargeCurrency },
        note: `Invoice #${invoiceRow.Invoice_ID} payment via Client Portal${
          chargeCurrency !== 'USD' ? ` (${chargeCurrency} @ ${fx.rates[chargeCurrency]})` : ''
        }`,
      });

      if (paymentRes.payment?.status !== 'COMPLETED') {
        return NextResponse.json(
          { success: false, error: `Payment was not completed (status: ${paymentRes.payment?.status || 'unknown'}).` },
          { status: 400 }
        );
      }

      const { error } = await supabase
        .from('Invoices')
        .update({ Status: 'Paid' })
        .eq('Invoice_ID', invoiceRow.Invoice_ID);

      if (error) throw error;
      return NextResponse.json({ success: true, paymentId: paymentRes.payment?.id });
    }

    if (action === 'mark_paid') {
      const { invoiceId, paypalOrderId, paypalStatus } = payload || {};
      if (!invoiceId) return NextResponse.json({ success: false, error: 'Missing invoiceId' }, { status: 400 });

      // Require completed PayPal capture proof to prevent free client-side invoice marking
      if (!paypalOrderId || paypalStatus !== 'COMPLETED') {
        return NextResponse.json(
          { success: false, error: 'Verified payment confirmation is required to mark this invoice paid.' },
          { status: 400 }
        );
      }

      // Verify the invoice belongs to this inquiry to prevent unauthorized updates
      const { data: invoiceCheck, error: checkError } = await supabase
        .from('Invoices')
        .select('Invoice_ID')
        .eq('Invoice_ID', invoiceId)
        .eq('Inquiry_ID', parsedInquiryId)
        .single();
        
      if (checkError || !invoiceCheck) {
        return NextResponse.json({ success: false, error: 'Invalid invoice or unauthorized' }, { status: 403 });
      }

      const { error } = await supabase
        .from('Invoices')
        .update({ Status: 'Paid' })
        .eq('Invoice_ID', invoiceId);
        
      if (error) throw error;
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ success: false, error: 'Unknown action' }, { status: 400 });

  } catch (error: unknown) {
    console.error('Portal API Action Error:', error);
    return NextResponse.json({ success: false, error: 'Unable to process portal action.' }, { status: 500 });
  }
}
