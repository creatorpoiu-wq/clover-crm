export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { createClient as createServerClient } from '@/utils/supabase/server';
import { createClient as createServiceClient } from '@supabase/supabase-js';
import { mergeAppConfigEmailMeta, parseEmailSettingsJson } from '@/lib/app-config-meta';
import { normalizeBillingDefaults } from '@/lib/invoice-pricing';

function getServiceClient() {
  return createServiceClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}

export async function GET(req: NextRequest) {
  try {
    const url = new URL(req.url);
    const slug = url.searchParams.get('slug');
    const queryUserId = url.searchParams.get('userId');

    // Public storefront read
    if (slug || queryUserId) {
      const supabase = getServiceClient();
      let targetUserId = queryUserId || '';
      let galleryId: number | null = null;
      if (slug) {
        const { data: gal } = await supabase
          .from('Galleries')
          .select('Gallery_ID, User_ID')
          .eq('Slug', slug)
          .maybeSingle();
        if (gal) {
          targetUserId = gal.User_ID;
          galleryId = gal.Gallery_ID;
        }
      }
      if (!targetUserId) {
        return NextResponse.json({ success: false, error: 'Store not found' }, { status: 404 });
      }

      const { data: cfg } = await supabase
        .from('AppConfig')
        .select('Email_Settings, Enable_Paypal, Paypal_Client_Id, Enable_Square, Square_App_Id, Square_Location_Id')
        .eq('user_id', targetUserId)
        .maybeSingle();

      const emailMeta = parseEmailSettingsJson(cfg?.Email_Settings);
      const storeSettings = emailMeta._store_settings || {};
      const stripeMeta = emailMeta._stripe_config || {};
      const billingDefaults = normalizeBillingDefaults(emailMeta._billing_defaults);
      const prot = galleryId ? emailMeta._gallery_protection?.[String(galleryId)] || {} : {};
      const banner = storeSettings.saleBanner || {};

      const isBannerActive =
        Boolean(banner.enabled) &&
        (!banner.expiresAt || new Date(banner.expiresAt).getTime() > Date.now());

      return NextResponse.json({
        success: true,
        publicSettings: {
          enableStripe: Boolean(stripeMeta.enableStripe && stripeMeta.stripeSecretKey),
          enablePaypal: Boolean(cfg?.Enable_Paypal && cfg?.Paypal_Client_Id),
          paypalClientId: cfg?.Paypal_Client_Id || '',
          enableSquare: Boolean(cfg?.Enable_Square && cfg?.Square_App_Id && cfg?.Square_Location_Id),
          squareAppId: cfg?.Square_App_Id || '',
          squareLocationId: cfg?.Square_Location_Id || '',
          taxRatePct: billingDefaults.defaultTaxRatePct,
          hasCoupons:
            (Array.isArray(storeSettings.storeCoupons) &&
              storeSettings.storeCoupons.some((c: any) => c.active !== false)) ||
            (isBannerActive && Boolean(banner.couponCode)),
          saleBanner: isBannerActive
            ? {
                enabled: true,
                headline: banner.headline || 'Early-Bird Print Sale',
                discountPct: Number(banner.discountPct) || 0,
                couponCode: String(banner.couponCode || '').toUpperCase(),
                expiresAt: banner.expiresAt || '',
              }
            : { enabled: false },
          digitalPricing: {
            singlePhotoPrice: Number(prot.extraPhotoPrice) || 15,
            fullGalleryPrice: Number(prot.fullGalleryDigitalPrice) || 149,
          },
        },
      });
    }

    // Authenticated photographer settings read
    const supabase = await createServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { data: cfg } = await supabase
      .from('AppConfig')
      .select('Email_Settings')
      .eq('user_id', user.id)
      .maybeSingle();

    const emailMeta = parseEmailSettingsJson(cfg?.Email_Settings);
    const storeSettings = emailMeta._store_settings || {};

    return NextResponse.json({
      success: true,
      settings: {
        hasProdigiApiKey: Boolean(storeSettings.prodigiApiKey),
        prodigiEnv: storeSettings.prodigiEnv === 'live' ? 'live' : 'sandbox',
        prodigiAutoFulfill: Boolean(storeSettings.prodigiAutoFulfill),
        storeCoupons: Array.isArray(storeSettings.storeCoupons) ? storeSettings.storeCoupons : [],
        saleBanner: storeSettings.saleBanner || {
          enabled: false,
          headline: 'Early-Bird Print Sale — Save on Prints & Wall Art',
          discountPct: 20,
          couponCode: 'EARLY20',
          expiresAt: '',
        },
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load store settings' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const {
      prodigiApiKey,
      prodigiEnv,
      prodigiAutoFulfill,
      storeCoupons,
      saleBanner,
      validateCouponCode,
      userId: publicUserId,
    } = body || {};

    // Public coupon validation helper if needed
    if (validateCouponCode && publicUserId) {
      return NextResponse.json({ success: false, error: 'Use /api/store/orders?coupon=... to validate' }, { status: 400 });
    }

    await mergeAppConfigEmailMeta(supabase, user.id, (curr) => {
      const prev = curr._store_settings && typeof curr._store_settings === 'object' ? curr._store_settings : {};
      const cleanCoupons = Array.isArray(storeCoupons)
        ? storeCoupons
            .map((c: any) => ({
              code: String(c?.code || '').trim().toUpperCase(),
              type: (c?.type === 'fixed' ? 'fixed' : 'percent') as 'percent' | 'fixed',
              value: Math.max(0, Number(c?.value) || 0),
              active: c?.active !== false,
            }))
            .filter((c: any) => c.code && c.value > 0)
        : prev.storeCoupons || [];

      return {
        ...curr,
        _store_settings: {
          ...prev,
          ...(typeof prodigiApiKey === 'string' && prodigiApiKey.trim()
            ? { prodigiApiKey: prodigiApiKey.trim() }
            : {}),
          prodigiEnv: prodigiEnv === 'live' ? 'live' : 'sandbox',
          prodigiAutoFulfill: Boolean(prodigiAutoFulfill),
          storeCoupons: cleanCoupons,
          saleBanner: saleBanner
            ? {
                enabled: Boolean(saleBanner.enabled),
                headline: String(saleBanner.headline || '').trim(),
                discountPct: Math.max(0, Math.min(90, Number(saleBanner.discountPct) || 0)),
                couponCode: String(saleBanner.couponCode || '').trim().toUpperCase(),
                expiresAt: String(saleBanner.expiresAt || '').trim(),
              }
            : prev.saleBanner || { enabled: false },
        },
      };
    });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to save store settings' },
      { status: 500 }
    );
  }
}
