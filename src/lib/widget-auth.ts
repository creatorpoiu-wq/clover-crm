import crypto from 'crypto';
import { createClient as createServiceClient } from '@supabase/supabase-js';
import { createClient as createServerClient } from '@/utils/supabase/server';

const TOKEN_PREFIX = 'clv_w_';

export function getWidgetServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  return createServiceClient(url, key);
}

export function hashWidgetSecret(secret: string): string {
  return crypto.createHash('sha256').update(secret).digest('hex');
}

export function generateWidgetTokenForUser(userId: string): {
  token: string;
  secretHash: string;
  hint: string;
} {
  const userPart = Buffer.from(userId, 'utf8').toString('base64url');
  const secretPart = crypto.randomBytes(24).toString('hex');
  const token = `${TOKEN_PREFIX}${userPart}.${secretPart}`;
  return {
    token,
    secretHash: hashWidgetSecret(secretPart),
    hint: secretPart.slice(-4),
  };
}

function safeTimingEqualHex(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
  } catch {
    return false;
  }
}

export interface WidgetAuthResult {
  userId: string;
  authMode: 'widget_token' | 'session' | 'env_key';
}

/**
 * Authenticates read-only widget requests via:
 * 1) Per-user widget token (`Authorization: Bearer clv_w_...` or `x-clover-widget-key`)
 * 2) Optional server env key (`CLOVER_WIDGET_API_KEY` + `CLOVER_WIDGET_USER_ID`)
 * 3) Authenticated Clover browser session cookie
 */
export async function authenticateWidgetRequest(req: Request): Promise<WidgetAuthResult | null> {
  const authHeader = req.headers.get('authorization') || '';
  const bearerToken = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : '';
  const headerKey = (req.headers.get('x-clover-widget-key') || '').trim();
  const rawToken = bearerToken || headerKey;

  // 1. Optional environment-configured API key (for headless/single-studio deployments)
  const envKey = process.env.CLOVER_WIDGET_API_KEY?.trim();
  const envUserId = process.env.CLOVER_WIDGET_USER_ID?.trim();
  if (rawToken && envKey && envUserId && safeTimingEqualHex(hashWidgetSecret(rawToken), hashWidgetSecret(envKey))) {
    return { userId: envUserId, authMode: 'env_key' };
  }

  // 2. Per-user widget token (`clv_w_<base64url(userId)>.<secret>`)
  if (rawToken && rawToken.startsWith(TOKEN_PREFIX)) {
    const body = rawToken.slice(TOKEN_PREFIX.length);
    const dotIdx = body.indexOf('.');
    if (dotIdx <= 0) return null;
    const encodedUserId = body.slice(0, dotIdx);
    const secretPart = body.slice(dotIdx + 1);
    if (!encodedUserId || !secretPart || secretPart.length < 16) return null;

    let userId = '';
    try {
      userId = Buffer.from(encodedUserId, 'base64url').toString('utf8');
    } catch {
      return null;
    }
    if (!/^[0-9a-f-]{32,40}$/i.test(userId)) return null;

    const service = getWidgetServiceClient();
    const { data: cfg } = await service
      .from('AppConfig')
      .select('Email_Settings')
      .eq('user_id', userId)
      .single();

    if (!cfg?.Email_Settings) return null;
    let settingsObj: Record<string, any> = {};
    try {
      settingsObj = JSON.parse(cfg.Email_Settings) || {};
    } catch {
      return null;
    }

    const storedHash = String(settingsObj?._widget_token?.hash || '');
    const candidateHash = hashWidgetSecret(secretPart);
    if (!storedHash || !safeTimingEqualHex(storedHash, candidateHash)) {
      return null;
    }

    return { userId, authMode: 'widget_token' };
  }

  // If a bearer/header token was explicitly sent and didn't match, reject immediately
  if (rawToken) {
    return null;
  }

  // 3. Fallback: authenticated Supabase session cookie
  try {
    const serverSupabase = await createServerClient();
    const {
      data: { user },
    } = await serverSupabase.auth.getUser();
    if (user?.id) {
      return { userId: user.id, authMode: 'session' };
    }
  } catch {
    // ignore cookie errors for non-browser clients
  }

  return null;
}
