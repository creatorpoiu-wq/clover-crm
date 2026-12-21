import { NextRequest, NextResponse } from 'next/server';
import { parseEmailSettingsJson } from '@/lib/app-config-meta';
import {
  verifyStripeWebhookSignature,
  type StripeCheckoutSessionResponse,
} from '@/lib/stripe-client';
import { fulfillPaidStripeSession } from '@/lib/stripe-fulfillment';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const signatureHeader = req.headers.get('stripe-signature');
    let event: any;

    try {
      event = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
    }

    const sessionObj = event?.data?.object as StripeCheckoutSessionResponse | undefined;
    const userId = String(sessionObj?.metadata?.userId || '').trim();
    const supabase = getSupabaseAdmin();

    let webhookSecret = process.env.STRIPE_WEBHOOK_SECRET || '';
    if (userId) {
      const { data: cfg } = await supabase
        .from('AppConfig')
        .select('Email_Settings')
        .eq('user_id', userId)
        .maybeSingle();
      const studioSecret =
        parseEmailSettingsJson(cfg?.Email_Settings)?._stripe_config?.stripeWebhookSecret;
      if (studioSecret) webhookSecret = studioSecret;
    }

    if (!webhookSecret) {
      return NextResponse.json(
        { error: 'Stripe webhook secret is not configured' },
        { status: 400 }
      );
    }

    const valid = verifyStripeWebhookSignature(rawBody, signatureHeader, webhookSecret);
    if (!valid) {
      return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 401 });
    }

    if (
      (event?.type === 'checkout.session.completed' ||
        event?.type === 'checkout.session.async_payment_succeeded') &&
      sessionObj &&
      sessionObj.payment_status === 'paid'
    ) {
      await fulfillPaidStripeSession({
        supabase,
        session: sessionObj,
        origin: req.nextUrl.origin,
      });
    }

    return NextResponse.json({ received: true });
  } catch (err: unknown) {
    console.error('[Stripe Webhook] error:', err);
    return NextResponse.json(
      { error: 'Webhook processing error' },
      { status: 500 }
    );
  }
}
