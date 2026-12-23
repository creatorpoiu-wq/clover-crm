import { NextRequest, NextResponse } from 'next/server';
import { parseEmailSettingsJson } from '@/lib/app-config-meta';
import {
  calculateInvoiceTotals,
  isInvoicePastGracePeriod,
  normalizeBillingDefaults,
} from '@/lib/invoice-pricing';
import { getPortalPinFromData, verifyPortalPin } from '@/lib/portal-pin';
import {
  createStripeCheckoutSession,
  createStripeCustomer,
  type StripeLineItemInput,
} from '@/lib/stripe-client';
import { convertFromUsd, normalizeCurrencyCode } from '@/lib/currency';
import { getStudioFxRates } from '@/lib/fx-rates-server';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { checkRateLimit } from '@/lib/rate-limit';

export async function POST(req: NextRequest) {
  try {
    const rl = await checkRateLimit(req, {
      key: 'stripe-checkout',
      limit: 30,
      windowSeconds: 600,
    });
    if (!rl.allowed) {
      return NextResponse.json(
        { success: false, error: 'Too many checkout requests. Please try again shortly.' },
        { status: 429 }
      );
    }

    const body = await req.json();
    const kind = String(body?.kind || 'invoice');
    const supabase = getSupabaseAdmin();
    const origin =
      (
        req.nextUrl.origin ||
        process.env.NEXT_PUBLIC_BASE_URL ||
        'https://clover-crm.vercel.app'
      ).replace(/\/+$/, '');

    // 1. PORTAL INVOICE CHECKOUT
    if (kind === 'invoice') {
      const rawInquiryId = String(body?.inquiryId || '');
      const cleanId = rawInquiryId.includes('-')
        ? rawInquiryId.split('-').pop() || ''
        : rawInquiryId;
      const inquiryId = Number(cleanId);
      const invoiceId = Number(body?.invoiceId);
      const pin = req.headers.get('x-portal-pin') || body?.pin || '';
      const tipAmount = Math.max(0, Number(body?.tipAmount) || 0);
      const promoCode = String(body?.promoCode || '').trim();
      const saveAutoPay = Boolean(body?.saveAutoPay);

      if (!inquiryId || !invoiceId) {
        return NextResponse.json(
          { success: false, error: 'Missing inquiryId or invoiceId' },
          { status: 400 }
        );
      }

      const { data: inquiry } = await supabase
        .from('Inquiries')
        .select('Inquiry_ID, user_id, Service_Type, Questionnaire_Data, Contacts(Name, Email)')
        .eq('Inquiry_ID', inquiryId)
        .single();

      if (!inquiry) {
        return NextResponse.json({ success: false, error: 'Inquiry not found' }, { status: 404 });
      }

      const expectedPin = getPortalPinFromData(inquiry.Questionnaire_Data);
      if (expectedPin && !verifyPortalPin(pin, expectedPin)) {
        return NextResponse.json({ success: false, error: 'Invalid portal PIN' }, { status: 401 });
      }

      const { data: invoice } = await supabase
        .from('Invoices')
        .select('Invoice_ID, Total_Amount, Due_Date, Status')
        .eq('Invoice_ID', invoiceId)
        .eq('Inquiry_ID', inquiryId)
        .single();

      if (!invoice) {
        return NextResponse.json({ success: false, error: 'Invoice not found' }, { status: 404 });
      }
      if (invoice.Status === 'Paid') {
        return NextResponse.json(
          { success: false, error: 'This invoice has already been paid.' },
          { status: 400 }
        );
      }

      const { data: cfg } = await supabase
        .from('AppConfig')
        .select('Company_Name, Email_Settings')
        .eq('user_id', inquiry.user_id)
        .single();

      const emailMeta = parseEmailSettingsJson(cfg?.Email_Settings);
      const stripeMeta = emailMeta._stripe_config || {};
      const billingDefaults = normalizeBillingDefaults(emailMeta._billing_defaults);
      const { fx, config: currencyConfig } = await getStudioFxRates(supabase, inquiry.user_id);
      const requestedCurrency = normalizeCurrencyCode(body?.currency);
      const chargeCurrency = currencyConfig.enabled ? requestedCurrency : 'USD';
      const activeFxRate = fx.rates[chargeCurrency] || 1;

      if (!stripeMeta.enableStripe || !stripeMeta.stripeSecretKey) {
        return NextResponse.json(
          { success: false, error: 'Stripe checkout is not enabled by this studio.' },
          { status: 400 }
        );
      }

      const applyLateFee =
        billingDefaults.lateFeeEnabled &&
        billingDefaults.lateFeeAmount > 0 &&
        isInvoicePastGracePeriod(
          invoice.Due_Date,
          billingDefaults.lateFeeGraceDays,
          invoice.Status
        );

      const pricing = calculateInvoiceTotals({
        subtotal: Number(invoice.Total_Amount) || 0,
        taxRatePct: billingDefaults.defaultTaxRatePct,
        tipAmount: billingDefaults.enableTips ? tipAmount : 0,
        promoCode,
        availablePromoCodes: billingDefaults.promoCodes,
        lateFeeAmount: applyLateFee ? billingDefaults.lateFeeAmount : 0,
      });

      const contact = Array.isArray((inquiry as any).Contacts)
        ? (inquiry as any).Contacts[0]
        : (inquiry as any).Contacts;
      const clientEmail = contact?.Email || undefined;
      const clientName = contact?.Name || 'Client';

      let customerId: string | null = null;
      const shouldSaveCard = Boolean(stripeMeta.enableAutoPay && saveAutoPay);
      if (shouldSaveCard) {
        customerId = inquiry.Questionnaire_Data?._autopay?.customerId || null;
        if (!customerId) {
          const customer = await createStripeCustomer({
            secretKey: stripeMeta.stripeSecretKey,
            email: clientEmail,
            name: clientName,
            metadata: { userId: inquiry.user_id, inquiryId: String(inquiryId) },
          });
          customerId = customer.id;
        }
      }

      const companyName = cfg?.Company_Name || 'Studio';
      const lineItems: StripeLineItemInput[] = [
        {
          name: `${companyName} — Invoice #${invoice.Invoice_ID}`,
          description: `${inquiry.Service_Type || 'Photography'} Services${
            pricing.appliedPromoCode ? ` (Promo ${pricing.appliedPromoCode} applied)` : ''
          }${chargeCurrency !== 'USD' ? ` · 1 USD = ${activeFxRate.toFixed(4)} ${chargeCurrency}` : ''}`,
          unitAmountCents: Math.round(convertFromUsd(pricing.taxableSubtotal, chargeCurrency, fx) * 100),
          quantity: 1,
        },
      ];

      if (pricing.taxAmount > 0) {
        lineItems.push({
          name: `Sales Tax (${pricing.taxRatePct}%)`,
          unitAmountCents: Math.round(convertFromUsd(pricing.taxAmount, chargeCurrency, fx) * 100),
          quantity: 1,
        });
      }
      if (pricing.lateFeeAmount > 0) {
        lineItems.push({
          name: 'Past-Due Late Fee',
          unitAmountCents: Math.round(convertFromUsd(pricing.lateFeeAmount, chargeCurrency, fx) * 100),
          quantity: 1,
        });
      }
      if (pricing.tipAmount > 0) {
        lineItems.push({
          name: 'Studio Gratuity / Tip',
          unitAmountCents: Math.round(convertFromUsd(pricing.tipAmount, chargeCurrency, fx) * 100),
          quantity: 1,
        });
      }

      const session = await createStripeCheckoutSession({
        secretKey: stripeMeta.stripeSecretKey,
        successUrl: `${origin}/portal/${encodeURIComponent(rawInquiryId)}?stripe_session_id={CHECKOUT_SESSION_ID}`,
        cancelUrl: `${origin}/portal/${encodeURIComponent(rawInquiryId)}?payment=cancelled`,
        customerId,
        customerEmail: clientEmail,
        setupFutureUsage: shouldSaveCard ? 'off_session' : null,
        lineItems,
        currency: chargeCurrency.toLowerCase(),
        metadata: {
          kind: 'invoice',
          userId: inquiry.user_id,
          inquiryId: String(inquiryId),
          invoiceId: String(invoice.Invoice_ID),
          saveAutoPay: shouldSaveCard ? 'true' : 'false',
          currency: chargeCurrency,
          fxRate: String(activeFxRate),
          taxAmount: String(pricing.taxAmount),
          tipAmount: String(pricing.tipAmount),
          lateFeeAmount: String(pricing.lateFeeAmount),
          discountAmount: String(pricing.discountAmount),
          promoCode: pricing.appliedPromoCode || '',
        },
      });

      return NextResponse.json({
        success: true,
        url: session.url,
        sessionId: session.id,
        pricing,
      });
    }

    // 2. PRINT STORE ORDER CHECKOUT
    if (kind === 'store_order') {
      const { gallerySlug, orderId, couponCode } = body || {};
      if (!gallerySlug || !orderId) {
        return NextResponse.json(
          { success: false, error: 'Missing gallerySlug or orderId' },
          { status: 400 }
        );
      }

      const { data: gallery } = await supabase
        .from('Galleries')
        .select('Gallery_ID, User_ID, Title, Client_Name, Slug')
        .eq('Slug', String(gallerySlug))
        .single();

      if (!gallery?.User_ID) {
        return NextResponse.json({ success: false, error: 'Gallery not found' }, { status: 404 });
      }

      const { data: cfg } = await supabase
        .from('AppConfig')
        .select('Company_Name, Email_Settings')
        .eq('user_id', gallery.User_ID)
        .single();

      const emailMeta = parseEmailSettingsJson(cfg?.Email_Settings);
      const stripeMeta = emailMeta._stripe_config || {};
      if (!stripeMeta.enableStripe || !stripeMeta.stripeSecretKey) {
        return NextResponse.json(
          { success: false, error: 'Online card checkout is not enabled for this store.' },
          { status: 400 }
        );
      }

      let orderRecord: any = null;
      if (String(orderId).startsWith('INQ-')) {
        const inqId = Number(String(orderId).replace('INQ-', ''));
        const { data: inq } = await supabase
          .from('Inquiries')
          .select('Questionnaire_Data')
          .eq('Inquiry_ID', inqId)
          .eq('user_id', gallery.User_ID)
          .single();
        orderRecord = inq?.Questionnaire_Data?._store_order;
      }

      if (!orderRecord || !Array.isArray(orderRecord.items) || orderRecord.items.length === 0) {
        return NextResponse.json({ success: false, error: 'Order details not found' }, { status: 404 });
      }

      const storeCoupons = Array.isArray(emailMeta._store_settings?.storeCoupons)
        ? emailMeta._store_settings.storeCoupons
        : [];
      const bannerCoupon = emailMeta._store_settings?.saleBanner;
      const combinedPromos = [
        ...storeCoupons,
        ...(bannerCoupon?.enabled && bannerCoupon?.couponCode && bannerCoupon?.discountPct
          ? [
              {
                code: String(bannerCoupon.couponCode).toUpperCase(),
                type: 'percent' as const,
                value: Number(bannerCoupon.discountPct),
                active: true,
              },
            ]
          : []),
      ];

      const subtotal = orderRecord.items.reduce(
        (s: number, it: any) => s + (Number(it.unitPrice) || 0) * Math.max(1, Number(it.quantity) || 1),
        0
      );
      const billingDefaults = normalizeBillingDefaults(emailMeta._billing_defaults);
      const pricing = calculateInvoiceTotals({
        subtotal,
        taxRatePct: billingDefaults.defaultTaxRatePct,
        promoCode: couponCode || orderRecord.couponCode,
        availablePromoCodes: combinedPromos,
      });

      const { fx: storeFx, config: storeCurrencyConfig } = await getStudioFxRates(supabase, gallery.User_ID);
      const storeCurrency = storeCurrencyConfig.enabled
        ? normalizeCurrencyCode(body?.currency)
        : 'USD';
      const storeFxRate = storeFx.rates[storeCurrency] || 1;
      const convertedStoreTotal = convertFromUsd(
        pricing.taxableSubtotal + pricing.taxAmount,
        storeCurrency,
        storeFx
      );

      const lineItems: StripeLineItemInput[] = [
        {
          name: `${cfg?.Company_Name || 'Studio'} Print Store (${gallery.Client_Name || gallery.Title})`,
          description: orderRecord.items
            .map((it: any) => `${it.quantity}× ${it.productName} (${it.variantLabel})`)
            .join(', ')
            .slice(0, 240),
          unitAmountCents: Math.round(convertedStoreTotal * 100),
          quantity: 1,
        },
      ];

      const session = await createStripeCheckoutSession({
        secretKey: stripeMeta.stripeSecretKey,
        successUrl: `${origin}/gallery/${encodeURIComponent(String(gallerySlug))}/store?stripe_session_id={CHECKOUT_SESSION_ID}&orderId=${encodeURIComponent(String(orderId))}`,
        cancelUrl: `${origin}/gallery/${encodeURIComponent(String(gallerySlug))}/store?payment=cancelled`,
        customerEmail: orderRecord.clientEmail || undefined,
        lineItems,
        currency: storeCurrency.toLowerCase(),
        metadata: {
          kind: 'store_order',
          userId: gallery.User_ID,
          galleryId: String(gallery.Gallery_ID),
          orderId: String(orderId),
          tableOrderNumericId: String(orderRecord.tableOrderId || '').replace('ORD-', ''),
          currency: storeCurrency,
          fxRate: String(storeFxRate),
        },
      });

      return NextResponse.json({
        success: true,
        url: session.url,
        sessionId: session.id,
      });
    }

    // 3. GALLERY DIGITAL DOWNLOAD UNLOCK CHECKOUT
    if (kind === 'digital_unlock') {
      const { slug, email, mediaId, mediaIds } = body || {};
      if (!slug) {
        return NextResponse.json({ success: false, error: 'Missing gallery slug' }, { status: 400 });
      }

      const { data: gallery } = await supabase
        .from('Galleries')
        .select('Gallery_ID, User_ID, Title, Client_Name, Slug')
        .eq('Slug', String(slug))
        .single();

      if (!gallery?.User_ID) {
        return NextResponse.json({ success: false, error: 'Gallery not found' }, { status: 404 });
      }

      const { data: cfg } = await supabase
        .from('AppConfig')
        .select('Company_Name, Email_Settings')
        .eq('user_id', gallery.User_ID)
        .single();

      const emailMeta = parseEmailSettingsJson(cfg?.Email_Settings);
      const stripeMeta = emailMeta._stripe_config || {};
      const prot = emailMeta._gallery_protection?.[String(gallery.Gallery_ID)] || {};

      if (!stripeMeta.enableStripe || !stripeMeta.stripeSecretKey) {
        return NextResponse.json(
          { success: false, error: 'Stripe checkout is not configured for this gallery.' },
          { status: 400 }
        );
      }

      const extraPhotoPrice = Math.max(1, Number(prot.extraPhotoPrice) || 15);
      const fullGalleryPrice = Math.max(5, Number(prot.fullGalleryDigitalPrice) || 149);

      // Resolve requested extra photo IDs (supports single mediaId, array mediaIds, or 'all')
      const rawIdList: number[] = Array.isArray(mediaIds)
        ? mediaIds.map((id: unknown) => Number(id)).filter((id: number) => Number.isFinite(id) && id > 0)
        : mediaId && mediaId !== 'all' && Number.isFinite(Number(mediaId)) && Number(mediaId) > 0
          ? [Number(mediaId)]
          : [];
      const uniqueRequestedIds = Array.from(new Set(rawIdList));

      let verifiedMediaIds: number[] = [];
      if (uniqueRequestedIds.length > 0) {
        const { data: validMedia } = await supabase
          .from('Gallery_Media')
          .select('Media_ID')
          .eq('Gallery_ID', gallery.Gallery_ID)
          .in('Media_ID', uniqueRequestedIds);
        verifiedMediaIds = (validMedia || [])
          .map((m: { Media_ID: number }) => Number(m.Media_ID))
          .filter((id: number) => Number.isFinite(id) && id > 0);
        if (verifiedMediaIds.length === 0) {
          return NextResponse.json(
            { success: false, error: 'Selected photos were not found in this gallery.' },
            { status: 400 }
          );
        }
      }

      const isFullGallery = verifiedMediaIds.length === 0;
      const photoCount = verifiedMediaIds.length;
      const amountUsd = isFullGallery
        ? fullGalleryPrice
        : Math.round(photoCount * extraPhotoPrice * 100) / 100;

      const { fx: unlockFx, config: unlockCurrencyConfig } = await getStudioFxRates(supabase, gallery.User_ID);
      const unlockCurrency = unlockCurrencyConfig.enabled
        ? normalizeCurrencyCode(body?.currency)
        : 'USD';
      const unlockFxRate = unlockFx.rates[unlockCurrency] || 1;
      const convertedUnlockAmount = convertFromUsd(amountUsd, unlockCurrency, unlockFx);

      const lineItemName = isFullGallery
        ? `Full Gallery Digital Download — ${gallery.Client_Name || gallery.Title}`
        : photoCount === 1
          ? `1 Extra High-Res Photo — ${gallery.Client_Name || gallery.Title}`
          : `${photoCount} Extra High-Res Photos — ${gallery.Client_Name || gallery.Title}`;

      const serializedMediaIds = verifiedMediaIds.join(',');
      if (!isFullGallery && serializedMediaIds.length > 480) {
        return NextResponse.json(
          { success: false, error: 'Too many individual photos selected. Please unlock the full gallery instead.' },
          { status: 400 }
        );
      }

      const session = await createStripeCheckoutSession({
        secretKey: stripeMeta.stripeSecretKey,
        successUrl: `${origin}/gallery/${encodeURIComponent(String(slug))}?stripe_session_id={CHECKOUT_SESSION_ID}`,
        cancelUrl: `${origin}/gallery/${encodeURIComponent(String(slug))}?unlock=cancelled`,
        customerEmail: email ? String(email).trim() : undefined,
        currency: unlockCurrency.toLowerCase(),
        lineItems: [
          {
            name: lineItemName,
            description: isFullGallery
              ? 'Unlimited high-resolution downloads for every photo in this gallery'
              : `${photoCount} additional digital download${photoCount === 1 ? '' : 's'} ($${extraPhotoPrice}/photo USD base)`,
            unitAmountCents: Math.round(convertedUnlockAmount * 100),
            quantity: 1,
          },
        ],
        metadata: {
          kind: 'digital_unlock',
          userId: gallery.User_ID,
          galleryId: String(gallery.Gallery_ID),
          email: String(email || '').trim().toLowerCase(),
          mediaId: isFullGallery ? 'all' : photoCount === 1 ? String(verifiedMediaIds[0]) : 'multi',
          ...(verifiedMediaIds.length > 0 ? { mediaIds: serializedMediaIds } : {}),
          currency: unlockCurrency,
          fxRate: String(unlockFxRate),
        },
      });

      return NextResponse.json({
        success: true,
        url: session.url,
        sessionId: session.id,
      });
    }

    return NextResponse.json({ success: false, error: 'Unsupported checkout kind' }, { status: 400 });
  } catch (err: unknown) {
    console.error('[Stripe Checkout POST] error:', err);
    return NextResponse.json(
      { success: false, error: 'Unable to start Stripe checkout.' },
      { status: 500 }
    );
  }
}
