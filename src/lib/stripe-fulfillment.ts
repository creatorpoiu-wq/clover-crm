import { mergeAppConfigEmailMeta, parseEmailSettingsJson } from '@/lib/app-config-meta';
import { runAutomations } from '@/lib/automationEngine';
import { submitProdigiOrder, type ProdigiEnv } from '@/lib/prodigi-client';
import type { StripeCheckoutSessionResponse } from '@/lib/stripe-client';

function absoluteMediaUrl(rawUrl: string | null | undefined, origin: string): string {
  if (!rawUrl) return '';
  if (/^https?:\/\//i.test(rawUrl)) return rawUrl;
  if (rawUrl.startsWith('/')) return `${origin.replace(/\/+$/, '')}${rawUrl}`;
  return rawUrl;
}

/**
 * Idempotent fulfillment for completed Stripe Checkout sessions (`invoice`, `store_order`, `digital_unlock`).
 * Called safely by both `/api/stripe/verify-session` and `/api/stripe/webhook`.
 */
export async function fulfillPaidStripeSession(params: {
  supabase: any;
  session: StripeCheckoutSessionResponse;
  origin?: string;
}): Promise<{ ok: boolean; kind: string; alreadyProcessed?: boolean }> {
  const { supabase, session } = params;
  const meta = session.metadata || {};
  const kind = String(meta.kind || 'invoice');
  const userId = String(meta.userId || '');
  const origin =
    (params.origin || process.env.NEXT_PUBLIC_BASE_URL || process.env.NEXT_PUBLIC_SITE_URL || 'https://clover-crm.vercel.app').replace(
      /\/+$/,
      ''
    );

  if (!userId) {
    return { ok: false, kind };
  }

  // Extract payment intent & saved payment method if Auto-Pay was enabled
  const paymentIntentObj =
    session.payment_intent && typeof session.payment_intent === 'object'
      ? session.payment_intent
      : null;
  const paymentMethodObj =
    paymentIntentObj?.payment_method && typeof paymentIntentObj.payment_method === 'object'
      ? paymentIntentObj.payment_method
      : null;
  const customerId =
    typeof session.customer === 'string'
      ? session.customer
      : session.customer && typeof session.customer === 'object'
        ? session.customer.id
        : null;
  const paymentMethodId = paymentMethodObj?.id || null;

  // 1. INVOICE PAYMENT
  if (kind === 'invoice') {
    const invoiceId = Number(meta.invoiceId);
    const inquiryId = Number(meta.inquiryId);
    if (!invoiceId || !inquiryId) return { ok: false, kind };

    const { data: inv } = await supabase
      .from('Invoices')
      .select('Invoice_ID, Status, Total_Amount')
      .eq('Invoice_ID', invoiceId)
      .eq('Inquiry_ID', inquiryId)
      .eq('user_id', userId)
      .maybeSingle();

    if (!inv) return { ok: false, kind };
    const alreadyPaid = inv.Status === 'Paid';

    if (!alreadyPaid) {
      await supabase
        .from('Invoices')
        .update({ Status: 'Paid' })
        .eq('Invoice_ID', invoiceId)
        .eq('user_id', userId);
    }

    // Store payment breakdown & Auto-Pay token on Inquiry Questionnaire_Data
    const { data: inquiryRow } = await supabase
      .from('Inquiries')
      .select('Questionnaire_Data, Pipeline_Stage')
      .eq('Inquiry_ID', inquiryId)
      .eq('user_id', userId)
      .maybeSingle();

    if (inquiryRow) {
      const qd =
        inquiryRow.Questionnaire_Data && typeof inquiryRow.Questionnaire_Data === 'object'
          ? { ...inquiryRow.Questionnaire_Data }
          : {};

      const existingMeta =
        qd._invoice_meta && typeof qd._invoice_meta === 'object' ? { ...qd._invoice_meta } : {};
      existingMeta[String(invoiceId)] = {
        stripeSessionId: session.id,
        paidAt: new Date().toISOString(),
        amountPaid: Number(session.amount_total || 0) / 100,
        taxAmount: Number(meta.taxAmount || 0),
        tipAmount: Number(meta.tipAmount || 0),
        lateFeeAmount: Number(meta.lateFeeAmount || 0),
        discountAmount: Number(meta.discountAmount || 0),
        promoCode: meta.promoCode || null,
      };
      qd._invoice_meta = existingMeta;

      if (meta.saveAutoPay === 'true' && customerId && paymentMethodId) {
        qd._autopay = {
          enabled: true,
          customerId,
          paymentMethodId,
          brand: paymentMethodObj?.card?.brand || 'card',
          last4: paymentMethodObj?.card?.last4 || '••••',
          updatedAt: new Date().toISOString(),
        };
      }

      const updateFields: Record<string, any> = { Questionnaire_Data: qd };
      if (!alreadyPaid && (inquiryRow.Pipeline_Stage === 'Sent Proposal' || inquiryRow.Pipeline_Stage === 'New Inquiry')) {
        updateFields.Pipeline_Stage = 'Booked';
      }

      await supabase
        .from('Inquiries')
        .update(updateFields)
        .eq('Inquiry_ID', inquiryId)
        .eq('user_id', userId);
    }

    if (!alreadyPaid) {
      try {
        const paidDollars = (Number(session.amount_total || 0) / 100).toFixed(2);
        await supabase.from('Notifications').insert({
          user_id: userId,
          Title: `Invoice #${invoiceId} Paid ($${paidDollars})`,
          Message: `Paid via Stripe Checkout${meta.saveAutoPay === 'true' ? ' (Auto-Pay enabled for future milestones)' : ''}.`,
          Link: '/dashboard/finance?tab=invoices',
          Is_Read: false,
        });
      } catch {
        // non-blocking
      }

      await runAutomations('invoice_paid', { inquiryId }).catch(() => {});
    }

    return { ok: true, kind, alreadyProcessed: alreadyPaid };
  }

  // 2. PRINT STORE ORDER PAYMENT
  if (kind === 'store_order') {
    const orderId = String(meta.orderId || '');
    if (!orderId) return { ok: false, kind };

    let orderRecord: any = null;
    let alreadyPaid = false;

    if (orderId.startsWith('INQ-')) {
      const inqId = Number(orderId.replace('INQ-', ''));
      const { data: inq } = await supabase
        .from('Inquiries')
        .select('Questionnaire_Data')
        .eq('Inquiry_ID', inqId)
        .eq('user_id', userId)
        .maybeSingle();

      orderRecord = inq?.Questionnaire_Data?._store_order;
      alreadyPaid =
        orderRecord?.status === 'Paid' ||
        orderRecord?.status === 'In Production' ||
        orderRecord?.status === 'Shipped';

      if (inq && orderRecord && !alreadyPaid) {
        const nextQd = {
          ...(inq.Questionnaire_Data || {}),
          _store_order: {
            ...orderRecord,
            status: 'Paid',
            paymentMethod: 'stripe',
            stripeSessionId: session.id,
            paidAt: new Date().toISOString(),
          },
        };
        await supabase
          .from('Inquiries')
          .update({ Questionnaire_Data: nextQd })
          .eq('Inquiry_ID', inqId)
          .eq('user_id', userId);
      }

      await supabase
        .from('Invoices')
        .update({ Status: 'Paid' })
        .eq('Inquiry_ID', inqId)
        .eq('user_id', userId);
    }

    const numericOrdId = orderId.startsWith('ORD-')
      ? Number(orderId.replace('ORD-', ''))
      : Number(meta.tableOrderNumericId || 0);
    if (numericOrdId > 0) {
      await supabase
        .from('Store_Orders')
        .update({ Status: 'Paid', Updated_At: new Date().toISOString() })
        .eq('Order_ID', numericOrdId)
        .eq('user_id', userId);
    }

    // Unlock any digital items in this order
    const items: any[] = Array.isArray(orderRecord?.items) ? orderRecord.items : [];
    const digitalItems = items.filter((it) => String(it?.category || '').toLowerCase() === 'digital');
    if (digitalItems.length > 0 && meta.galleryId) {
      const hasFullArchive = digitalItems.some((d) => !d.photoId);
      const digitalPhotoIds = Array.from(
        new Set(
          digitalItems
            .map((d) => Number(d.photoId))
            .filter((n) => Number.isFinite(n) && n > 0)
        )
      );
      await grantDigitalUnlock({
        supabase,
        userId,
        galleryId: Number(meta.galleryId),
        email: orderRecord?.clientEmail || session.customer_details?.email || '',
        mediaTarget: hasFullArchive || digitalPhotoIds.length === 0
          ? 'all'
          : digitalPhotoIds.length === 1
            ? digitalPhotoIds[0]
            : digitalPhotoIds,
        sessionId: session.id,
      });
    }

    // Auto-submit printable items to Prodigi if enabled
    if (!alreadyPaid && orderRecord) {
      try {
        const { data: cfg } = await supabase
          .from('AppConfig')
          .select('Email_Settings')
          .eq('user_id', userId)
          .maybeSingle();
        const settingsObj = parseEmailSettingsJson(cfg?.Email_Settings);
        const storeSettings = settingsObj._store_settings || {};
        const printItems = items.filter(
          (it) => String(it?.category || '').toLowerCase() !== 'digital' && it.photoUrl
        );

        if (storeSettings.prodigiAutoFulfill && storeSettings.prodigiApiKey && printItems.length > 0) {
          const prodigiRes = await submitProdigiOrder({
            apiKey: storeSettings.prodigiApiKey,
            env: (storeSettings.prodigiEnv as ProdigiEnv) || 'sandbox',
            merchantReference: orderId,
            recipientName: orderRecord.clientName || 'Gallery Client',
            recipientEmail: orderRecord.clientEmail || '',
            shippingAddress: orderRecord.shippingAddress || '',
            items: printItems.map((it) => ({
              sku: it.prodigiSku,
              productName: it.productName,
              variantLabel: it.variantLabel,
              category: it.category,
              copies: Number(it.quantity) || 1,
              photoUrl: absoluteMediaUrl(it.photoUrl, origin),
            })),
          });

          if (orderId.startsWith('INQ-')) {
            const inqId = Number(orderId.replace('INQ-', ''));
            const { data: freshInq } = await supabase
              .from('Inquiries')
              .select('Questionnaire_Data')
              .eq('Inquiry_ID', inqId)
              .maybeSingle();
            if (freshInq?.Questionnaire_Data?._store_order) {
              await supabase
                .from('Inquiries')
                .update({
                  Questionnaire_Data: {
                    ...freshInq.Questionnaire_Data,
                    _store_order: {
                      ...freshInq.Questionnaire_Data._store_order,
                      status: 'In Production',
                      prodigiOrderId: prodigiRes.id,
                      trackingNumber: prodigiRes.trackingNumber || '',
                    },
                  },
                })
                .eq('Inquiry_ID', inqId);
            }
          }
        }
      } catch (prodigiErr) {
        console.error('[Stripe Fulfillment] Prodigi auto-submit error:', prodigiErr);
      }

      try {
        await supabase.from('Notifications').insert({
          user_id: userId,
          Title: `Print Store Order Paid ($${(Number(session.amount_total || 0) / 100).toFixed(2)})`,
          Message: `${orderRecord.clientName || 'A client'} completed payment for order ${orderId}.`,
          Link: '/dashboard/store',
          Is_Read: false,
        });
      } catch {
        // non-blocking
      }
    }

    return { ok: true, kind, alreadyProcessed: alreadyPaid };
  }

  // 3. GALLERY DIGITAL DOWNLOAD UNLOCK
  if (kind === 'digital_unlock') {
    const galleryId = Number(meta.galleryId);
    const email = String(
      meta.email || session.customer_details?.email || 'guest@gallery.local'
    )
      .trim()
      .toLowerCase();

    const parsedMediaIds = String(meta.mediaIds || '')
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n) && n > 0);

    const mediaTarget: number | number[] | 'all' =
      parsedMediaIds.length > 1
        ? parsedMediaIds
        : parsedMediaIds.length === 1
          ? parsedMediaIds[0]
          : meta.mediaId && meta.mediaId !== 'all' && meta.mediaId !== 'multi'
            ? Number(meta.mediaId)
            : 'all';

    if (!galleryId) return { ok: false, kind };
    await grantDigitalUnlock({
      supabase,
      userId,
      galleryId,
      email,
      mediaTarget,
      sessionId: session.id,
    });

    try {
      const unlockSummary =
        mediaTarget === 'all'
          ? 'full gallery downloads'
          : Array.isArray(mediaTarget)
            ? `${mediaTarget.length} extra photos`
            : `photo #${mediaTarget}`;
      await supabase.from('Notifications').insert({
        user_id: userId,
        Title: `Digital Download Unlocked ($${(Number(session.amount_total || 0) / 100).toFixed(2)})`,
        Message: `${email} unlocked ${unlockSummary}.`,
        Link: `/dashboard/galleries/${galleryId}`,
        Is_Read: false,
      });
    } catch {
      // non-blocking
    }

    return { ok: true, kind };
  }

  return { ok: true, kind };
}

async function grantDigitalUnlock(params: {
  supabase: any;
  userId: string;
  galleryId: number;
  email: string;
  mediaTarget: number | number[] | 'all';
  sessionId: string;
}) {
  const cleanEmail = (params.email || 'guest@gallery.local').trim().toLowerCase();
  await mergeAppConfigEmailMeta(params.supabase, params.userId, (curr) => {
    const unlocks =
      curr._gallery_digital_unlocks && typeof curr._gallery_digital_unlocks === 'object'
        ? { ...curr._gallery_digital_unlocks }
        : {};
    const galKey = String(params.galleryId);
    const galUnlocks = Array.isArray(unlocks[galKey]) ? [...unlocks[galKey]] : [];

    const exists = galUnlocks.some((u: any) => u?.sessionId === params.sessionId);
    if (!exists) {
      if (params.mediaTarget === 'all') {
        galUnlocks.push({
          email: cleanEmail,
          scope: 'all',
          mediaId: null,
          sessionId: params.sessionId,
          unlockedAt: new Date().toISOString(),
        });
      } else if (Array.isArray(params.mediaTarget)) {
        galUnlocks.push({
          email: cleanEmail,
          scope: 'multi',
          mediaId: null,
          mediaIds: params.mediaTarget,
          sessionId: params.sessionId,
          unlockedAt: new Date().toISOString(),
        });
      } else {
        galUnlocks.push({
          email: cleanEmail,
          scope: 'single',
          mediaId: params.mediaTarget,
          sessionId: params.sessionId,
          unlockedAt: new Date().toISOString(),
        });
      }
    }
    unlocks[galKey] = galUnlocks.slice(-300);
    return { ...curr, _gallery_digital_unlocks: unlocks };
  });
}
