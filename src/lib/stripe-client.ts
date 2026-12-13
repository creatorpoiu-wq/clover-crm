import crypto from 'crypto';

const STRIPE_API_BASE = 'https://api.stripe.com/v1';

export interface StripeLineItemInput {
  name: string;
  description?: string;
  unitAmountCents: number;
  quantity: number;
}

export interface CreateStripeCheckoutInput {
  secretKey: string;
  mode?: 'payment' | 'setup';
  successUrl: string;
  cancelUrl: string;
  customerEmail?: string | null;
  customerId?: string | null;
  setupFutureUsage?: 'off_session' | 'on_session' | null;
  lineItems: StripeLineItemInput[];
  currency?: string;
  metadata?: Record<string, string>;
  paymentMethodTypes?: string[];
}

export interface StripeCheckoutSessionResponse {
  id: string;
  url: string | null;
  payment_status?: string;
  status?: string;
  amount_total?: number;
  currency?: string;
  customer?: string | { id: string } | null;
  customer_details?: {
    email?: string | null;
    name?: string | null;
  } | null;
  payment_intent?:
    | string
    | {
        id: string;
        status?: string;
        payment_method?:
          | string
          | {
              id: string;
              card?: { brand?: string; last4?: string };
            }
          | null;
      }
    | null;
  metadata?: Record<string, string>;
}

function appendFormValue(params: URLSearchParams, prefix: string, value: unknown): void {
  if (value === undefined || value === null) return;
  if (Array.isArray(value)) {
    value.forEach((item, idx) => {
      appendFormValue(params, `${prefix}[${idx}]`, item);
    });
    return;
  }
  if (typeof value === 'object') {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      appendFormValue(params, `${prefix}[${k}]`, v);
    }
    return;
  }
  params.append(prefix, String(value));
}

function encodeStripeForm(payload: Record<string, unknown>): string {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(payload)) {
    appendFormValue(params, k, v);
  }
  return params.toString();
}

async function stripeRequest<T>(
  secretKey: string,
  method: 'GET' | 'POST',
  endpoint: string,
  body?: Record<string, unknown>
): Promise<T> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${secretKey.trim()}`,
  };
  let requestBody: string | undefined;
  if (method === 'POST' && body) {
    headers['Content-Type'] = 'application/x-www-form-urlencoded';
    requestBody = encodeStripeForm(body);
  }

  const res = await fetch(`${STRIPE_API_BASE}${endpoint}`, {
    method,
    headers,
    body: requestBody,
    cache: 'no-store',
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errMsg =
      (data as any)?.error?.message || `Stripe API error (HTTP ${res.status})`;
    throw new Error(errMsg);
  }
  return data as T;
}

export async function createStripeCustomer(params: {
  secretKey: string;
  email?: string | null;
  name?: string | null;
  metadata?: Record<string, string>;
}): Promise<{ id: string }> {
  return stripeRequest<{ id: string }>(params.secretKey, 'POST', '/customers', {
    ...(params.email ? { email: params.email } : {}),
    ...(params.name ? { name: params.name } : {}),
    ...(params.metadata ? { metadata: params.metadata } : {}),
  });
}

export async function createStripeCheckoutSession(
  input: CreateStripeCheckoutInput
): Promise<StripeCheckoutSessionResponse> {
  const currency = (input.currency || 'usd').toLowerCase();
  const payload: Record<string, unknown> = {
    mode: input.mode || 'payment',
    success_url: input.successUrl,
    cancel_url: input.cancelUrl,
    line_items: input.lineItems.map((li) => ({
      price_data: {
        currency,
        unit_amount: Math.max(50, Math.round(li.unitAmountCents)),
        product_data: {
          name: li.name.slice(0, 120),
          ...(li.description ? { description: li.description.slice(0, 250) } : {}),
        },
      },
      quantity: Math.max(1, Math.round(li.quantity || 1)),
    })),
    ...(input.paymentMethodTypes?.length
      ? { payment_method_types: input.paymentMethodTypes }
      : {}),
    ...(input.customerId
      ? { customer: input.customerId }
      : input.customerEmail
        ? { customer_email: input.customerEmail }
        : {}),
    ...(input.setupFutureUsage
      ? { payment_intent_data: { setup_future_usage: input.setupFutureUsage } }
      : {}),
    ...(input.metadata ? { metadata: input.metadata } : {}),
  };

  return stripeRequest<StripeCheckoutSessionResponse>(
    input.secretKey,
    'POST',
    '/checkout/sessions',
    payload
  );
}

export async function retrieveStripeCheckoutSession(
  secretKey: string,
  sessionId: string
): Promise<StripeCheckoutSessionResponse> {
  const encodedId = encodeURIComponent(sessionId);
  return stripeRequest<StripeCheckoutSessionResponse>(
    secretKey,
    'GET',
    `/checkout/sessions/${encodedId}?expand[]=payment_intent.payment_method`
  );
}

export async function chargeStripeOffSession(params: {
  secretKey: string;
  amountCents: number;
  currency?: string;
  customerId: string;
  paymentMethodId: string;
  description?: string;
  metadata?: Record<string, string>;
}): Promise<{ id: string; status: string }> {
  return stripeRequest<{ id: string; status: string }>(
    params.secretKey,
    'POST',
    '/payment_intents',
    {
      amount: Math.max(50, Math.round(params.amountCents)),
      currency: (params.currency || 'usd').toLowerCase(),
      customer: params.customerId,
      payment_method: params.paymentMethodId,
      off_session: 'true',
      confirm: 'true',
      ...(params.description ? { description: params.description.slice(0, 250) } : {}),
      ...(params.metadata ? { metadata: params.metadata } : {}),
    }
  );
}

export function verifyStripeWebhookSignature(
  rawBody: string,
  signatureHeader: string | null,
  webhookSecret: string,
  toleranceSeconds = 300
): boolean {
  if (!signatureHeader || !webhookSecret) return false;

  const parts = signatureHeader.split(',').map((p) => p.trim());
  let timestamp = '';
  const signatures: string[] = [];

  for (const part of parts) {
    const [k, v] = part.split('=');
    if (k === 't' && v) timestamp = v;
    if (k === 'v1' && v) signatures.push(v);
  }

  if (!timestamp || signatures.length === 0) return false;

  const tsNum = Number(timestamp);
  if (!Number.isFinite(tsNum)) return false;
  const nowSec = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSec - tsNum) > toleranceSeconds) return false;

  const signedPayload = `${timestamp}.${rawBody}`;
  const expected = crypto
    .createHmac('sha256', webhookSecret.trim())
    .update(signedPayload, 'utf8')
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  return signatures.some((sig) => {
    const sigBuf = Buffer.from(sig, 'utf8');
    return sigBuf.length === expectedBuf.length && crypto.timingSafeEqual(sigBuf, expectedBuf);
  });
}
