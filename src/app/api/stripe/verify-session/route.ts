import { NextRequest, NextResponse } from 'next/server';
import { createClient as createServiceClient } from '@supabase/supabase-js';
import { parseEmailSettingsJson } from '@/lib/app-config-meta';
import { retrieveStripeCheckoutSession } from '@/lib/stripe-client';
import { fulfillPaidStripeSession } from '@/lib/stripe-fulfillment';

function getServiceClient() {
  return createServiceClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const sessionId = String(body?.sessionId || '').trim();
    const hintInquiryId = body?.inquiryId ? Number(String(body.inquiryId).split('-').pop()) : 0;
    const hintSlug = body?.slug ? String(body.slug).trim() : '';

    if (!sessionId) {
      return NextResponse.json({ success: false, error: 'Missing sessionId' }, { status: 400 });
    }

    const supabase = getServiceClient();
    let userId = String(body?.userId || '').trim();

    if (!userId && hintInquiryId) {
      const { data: inq } = await supabase
        .from('Inquiries')
        .select('user_id')
        .eq('Inquiry_ID', hintInquiryId)
        .maybeSingle();
      userId = inq?.user_id || '';
    }

    if (!userId && hintSlug) {
      const { data: gal } = await supabase
        .from('Galleries')
        .select('User_ID')
        .eq('Slug', hintSlug)
        .maybeSingle();
      userId = gal?.User_ID || '';
    }

    if (!userId) {
      return NextResponse.json(
        { success: false, error: 'Unable to determine studio owner for payment verification.' },
        { status: 400 }
      );
    }

    const { data: cfg } = await supabase
      .from('AppConfig')
      .select('Email_Settings')
      .eq('user_id', userId)
      .single();

    const secretKey = parseEmailSettingsJson(cfg?.Email_Settings)?._stripe_config?.stripeSecretKey;
    if (!secretKey) {
      return NextResponse.json(
        { success: false, error: 'Stripe secret key is not configured.' },
        { status: 400 }
      );
    }

    const session = await retrieveStripeCheckoutSession(secretKey, sessionId);
    if (session.payment_status !== 'paid') {
      return NextResponse.json({
        success: true,
        paid: false,
        status: session.payment_status || session.status,
      });
    }

    const result = await fulfillPaidStripeSession({
      supabase,
      session,
      origin: req.nextUrl.origin,
    });

    return NextResponse.json({
      success: true,
      paid: true,
      kind: result.kind,
      alreadyProcessed: Boolean(result.alreadyProcessed),
    });
  } catch (err: any) {
    console.error('[Stripe Verify Session] error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to verify payment session' },
      { status: 500 }
    );
  }
}
