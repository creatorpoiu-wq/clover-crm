export type ProdigiEnv = 'sandbox' | 'live';

export interface ProdigiSubmitItem {
  sku?: string;
  productName?: string;
  variantLabel?: string;
  category?: string;
  copies: number;
  photoUrl: string;
}

export interface ProdigiOrderResult {
  id: string;
  status: string;
  trackingNumber?: string;
  trackingUrl?: string;
}

const DEFAULT_SKU_MAP: Array<{ match: RegExp; sku: string }> = [
  { match: /5\s*[x×]\s*7/i, sku: 'GLOBAL-FAP-5X7' },
  { match: /8\s*[x×]\s*10/i, sku: 'GLOBAL-FAP-8X10' },
  { match: /11\s*[x×]\s*14/i, sku: 'GLOBAL-FAP-11X14' },
  { match: /16\s*[x×]\s*20/i, sku: 'GLOBAL-CAN-16X20' },
  { match: /16\s*[x×]\s*24/i, sku: 'GLOBAL-CFPM-16X24' },
  { match: /20\s*[x×]\s*30/i, sku: 'GLOBAL-CFPM-20X30' },
  { match: /24\s*[x×]\s*36/i, sku: 'GLOBAL-CFPM-24X36' },
  { match: /canvas/i, sku: 'GLOBAL-CAN-16X20' },
  { match: /framed|wall/i, sku: 'GLOBAL-CFPM-11X14' },
  { match: /card/i, sku: 'GLOBAL-FAP-5X7' },
  { match: /album|book/i, sku: 'GLOBAL-PHB-8X8' },
];

export function resolveProdigiSku(item: {
  sku?: string;
  productName?: string;
  variantLabel?: string;
  category?: string;
}): string {
  if (item.sku && item.sku.trim()) return item.sku.trim();
  const hay = `${item.variantLabel || ''} ${item.productName || ''} ${item.category || ''}`;
  for (const rule of DEFAULT_SKU_MAP) {
    if (rule.match.test(hay)) return rule.sku;
  }
  return 'GLOBAL-FAP-8X10';
}

function getProdigiBaseUrl(env: ProdigiEnv): string {
  return env === 'live'
    ? 'https://api.prodigi.com/v4.0'
    : 'https://api.sandbox.prodigi.com/v4.0';
}

function parseShippingAddress(raw: string, recipientName: string, email: string) {
  const lines = String(raw || '')
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const line1 = lines[0] || raw.trim() || 'Address Pending';
  const townOrCity = lines[1] || 'City';
  const postalOrCountry = lines[2] || '';
  const zipMatch = postalOrCountry.match(/\b([A-Z0-9]{3,10}(?:-[A-Z0-9]{2,4})?)\b/i);
  const countryMatch = raw.match(/\b(US|USA|United States|UK|GB|CA|Canada|JM|Jamaica|AU|Australia)\b/i);

  let countryCode = 'US';
  if (countryMatch) {
    const c = countryMatch[1].toUpperCase();
    if (c === 'UK' || c === 'GB') countryCode = 'GB';
    else if (c === 'CA' || c === 'CANADA') countryCode = 'CA';
    else if (c === 'JM' || c === 'JAMAICA') countryCode = 'JM';
    else if (c === 'AU' || c === 'AUSTRALIA') countryCode = 'AU';
  }

  return {
    name: recipientName || 'Gallery Client',
    email: email || undefined,
    address: {
      line1,
      postalOrZipCode: zipMatch ? zipMatch[1] : '10001',
      countryCode,
      townOrCity,
    },
  };
}

export async function submitProdigiOrder(params: {
  apiKey: string;
  env?: ProdigiEnv;
  merchantReference: string;
  recipientName: string;
  recipientEmail: string;
  shippingAddress: string;
  items: ProdigiSubmitItem[];
}): Promise<ProdigiOrderResult> {
  const env: ProdigiEnv = params.env === 'live' ? 'live' : 'sandbox';
  const baseUrl = getProdigiBaseUrl(env);

  const printableItems = params.items.filter(
    (it) => it.photoUrl && /^https?:\/\//i.test(it.photoUrl)
  );
  if (printableItems.length === 0) {
    throw new Error(
      'At least one item must have a public HTTPS photo URL to submit to Prodigi.'
    );
  }

  const body = {
    merchantReference: params.merchantReference,
    shippingMethod: 'Standard',
    recipient: parseShippingAddress(
      params.shippingAddress,
      params.recipientName,
      params.recipientEmail
    ),
    items: printableItems.map((it) => ({
      merchantReference: `${params.merchantReference}-${resolveProdigiSku(it)}`,
      sku: resolveProdigiSku(it),
      copies: Math.max(1, Math.round(it.copies || 1)),
      sizing: 'fillPrintArea',
      assets: [
        {
          printArea: 'default',
          url: it.photoUrl,
        },
      ],
    })),
  };

  const res = await fetch(`${baseUrl}/Orders`, {
    method: 'POST',
    headers: {
      'X-API-Key': params.apiKey.trim(),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
    cache: 'no-store',
  });

  const data = (await res.json().catch(() => ({}))) as any;
  if (!res.ok) {
    const errMsg =
      data?.statusText || data?.message || `Prodigi API error (HTTP ${res.status})`;
    throw new Error(errMsg);
  }

  const order = data?.order || data;
  const shipment = Array.isArray(order?.shipments) ? order.shipments[0] : null;
  return {
    id: String(order?.id || ''),
    status: String(order?.status?.stage || 'InProgress'),
    trackingNumber: shipment?.tracking?.number || undefined,
    trackingUrl: shipment?.tracking?.url || undefined,
  };
}

export async function getProdigiOrderStatus(params: {
  apiKey: string;
  env?: ProdigiEnv;
  prodigiOrderId: string;
}): Promise<ProdigiOrderResult> {
  const env: ProdigiEnv = params.env === 'live' ? 'live' : 'sandbox';
  const baseUrl = getProdigiBaseUrl(env);

  const res = await fetch(
    `${baseUrl}/Orders/${encodeURIComponent(params.prodigiOrderId)}`,
    {
      method: 'GET',
      headers: {
        'X-API-Key': params.apiKey.trim(),
        Accept: 'application/json',
      },
      cache: 'no-store',
    }
  );

  const data = (await res.json().catch(() => ({}))) as any;
  if (!res.ok) {
    throw new Error(data?.message || `Prodigi status error (HTTP ${res.status})`);
  }

  const order = data?.order || data;
  const shipment = Array.isArray(order?.shipments) ? order.shipments[0] : null;
  return {
    id: String(order?.id || params.prodigiOrderId),
    status: String(order?.status?.stage || 'InProgress'),
    trackingNumber: shipment?.tracking?.number || undefined,
    trackingUrl: shipment?.tracking?.url || undefined,
  };
}
