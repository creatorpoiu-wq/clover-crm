import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { google } from 'googleapis';
import { createClient as createServiceClient } from '@supabase/supabase-js';
import { createClient } from '@/utils/supabase/server';

export const GOOGLE_SSO_STATE_PREFIX = 'clover_sso.';

export type GoogleSsoTarget = 'mobile' | 'desktop' | 'web';

interface SignedSsoPayload {
  target: GoogleSsoTarget;
  redirectUri: string;
  mobileRedirect?: string;
  rawNonce: string;
  exp: number;
}

function getSigningSecret(): string {
  const secret =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.GOOGLE_CLIENT_SECRET ||
    '';
  if (!secret) {
    throw new Error('Server signing secret is not configured.');
  }
  return secret;
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function signSsoState(payload: SignedSsoPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');
  return `${GOOGLE_SSO_STATE_PREFIX}${encoded}.${sig}`;
}

function verifySsoState(state: string): SignedSsoPayload | null {
  if (!state || !state.startsWith(GOOGLE_SSO_STATE_PREFIX)) return null;
  const rest = state.slice(GOOGLE_SSO_STATE_PREFIX.length);
  const dotIdx = rest.lastIndexOf('.');
  if (dotIdx <= 0) return null;

  const encoded = rest.slice(0, dotIdx);
  const sig = rest.slice(dotIdx + 1);
  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as SignedSsoPayload;
    if (!parsed?.exp || Date.now() > parsed.exp) return null;
    if (!parsed.redirectUri || !parsed.rawNonce) return null;
    return parsed;
  } catch {
    return null;
  }
}

function isAllowedMobileRedirect(uri?: string | null): boolean {
  if (!uri) return false;
  return (
    uri.startsWith('clovermobile://') ||
    uri.startsWith('exp://') ||
    uri.startsWith('exps://')
  );
}

/**
 * Builds a direct `https://accounts.google.com/o/oauth2/v2/auth` URL so Mobile & Desktop
 * sign-in goes straight to Google (never displaying `*.supabase.co`).
 * Uses `/api/gmail/callback` as the Google redirect URI because it is already authorized
 * in Google Cloud Console for `GOOGLE_CLIENT_ID`.
 */
export function buildDirectGoogleAuthUrl(params: {
  origin: string;
  target: GoogleSsoTarget;
  mobileRedirect?: string | null;
}): { url?: string; error?: string } {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    return { error: 'Google OAuth credentials are not configured on the server.' };
  }

  const cleanOrigin = params.origin.replace(/\/+$/, '');
  const redirectUri = `${cleanOrigin}/api/gmail/callback`;
  const rawNonce = crypto.randomBytes(24).toString('hex');
  const hashedNonce = sha256Hex(rawNonce);

  const safeMobileRedirect =
    params.target === 'mobile' && isAllowedMobileRedirect(params.mobileRedirect)
      ? params.mobileRedirect!
      : params.target === 'mobile'
        ? 'clovermobile://auth/callback'
        : undefined;

  const state = signSsoState({
    target: params.target,
    redirectUri,
    mobileRedirect: safeMobileRedirect,
    rawNonce,
    exp: Date.now() + 10 * 60 * 1000, // 10 minutes
  });

  const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  authUrl.searchParams.set('client_id', clientId);
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('scope', 'openid email profile');
  authUrl.searchParams.set('prompt', 'select_account');
  authUrl.searchParams.set('nonce', hashedNonce);
  authUrl.searchParams.set('state', state);

  return { url: authUrl.toString() };
}

function redirectError(origin: string, payload: SignedSsoPayload | null, message: string) {
  if (payload?.target === 'mobile' && isAllowedMobileRedirect(payload.mobileRedirect)) {
    const mobileErr = `${payload.mobileRedirect}?error=${encodeURIComponent(message)}`;
    return NextResponse.redirect(mobileErr);
  }
  const dest = new URL('/login', origin);
  dest.searchParams.set('error', message);
  return NextResponse.redirect(dest);
}

/**
 * Handles the Google OAuth callback for direct Clover Mobile & Desktop sign-in.
 */
export async function handleGoogleSsoCallback(req: NextRequest): Promise<NextResponse> {
  const url = new URL(req.url);
  const origin = `${url.protocol}//${url.host}`;
  const stateParam = url.searchParams.get('state') || '';
  const code = url.searchParams.get('code');
  const oauthError = url.searchParams.get('error');

  const payload = verifySsoState(stateParam);
  if (!payload) {
    return redirectError(origin, null, 'Sign-in session expired. Please try again.');
  }

  if (oauthError) {
    return redirectError(origin, payload, 'Google sign-in was cancelled.');
  }

  if (!code) {
    return redirectError(origin, payload, 'Missing authorization code from Google.');
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return redirectError(origin, payload, 'Google sign-in is not configured on the server.');
  }

  try {
    const oAuth2Client = new google.auth.OAuth2(clientId, clientSecret, payload.redirectUri);
    const { tokens } = await oAuth2Client.getToken(code);

    if (!tokens.id_token) {
      return redirectError(origin, payload, 'Google did not return an identity token.');
    }

    // Cryptographically verify Google's ID token and nonce
    const ticket = await oAuth2Client.verifyIdToken({
      idToken: tokens.id_token,
      audience: clientId,
    });
    const idPayload = ticket.getPayload();
    const googleEmail = idPayload?.email?.trim().toLowerCase();
    const expectedNonce = sha256Hex(payload.rawNonce);

    if (!googleEmail || !idPayload?.email_verified) {
      return redirectError(origin, payload, 'Your Google account email must be verified.');
    }
    if (idPayload.nonce && idPayload.nonce !== expectedNonce) {
      return redirectError(origin, payload, 'Invalid sign-in nonce. Please try again.');
    }

    // 1. Primary path: Supabase native Google ID Token sign-in (sets SSR cookies automatically)
    const supabase = await createClient();
    let activeSession: { access_token: string; refresh_token: string } | null = null;

    const idTokenRes = await supabase.auth.signInWithIdToken({
      provider: 'google',
      token: tokens.id_token,
      nonce: payload.rawNonce,
    });

    if (!idTokenRes.error && idTokenRes.data.session) {
      activeSession = {
        access_token: idTokenRes.data.session.access_token,
        refresh_token: idTokenRes.data.session.refresh_token,
      };
    } else if (process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.NEXT_PUBLIC_SUPABASE_URL) {
      // 2. Seamless fallback if GOOGLE_CLIENT_ID isn't yet duplicated in Supabase's Authorized Client IDs:
      // Google's ID token was already cryptographically verified above via Google's public keys.
      const admin = createServiceClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL,
        process.env.SUPABASE_SERVICE_ROLE_KEY,
        { auth: { autoRefreshToken: false, persistSession: false } }
      );

      let linkRes = await admin.auth.admin.generateLink({
        type: 'magiclink',
        email: googleEmail,
      });

      if (linkRes.error) {
        // Create confirmed account for first-time Google user, then generate session link
        await admin.auth.admin.createUser({
          email: googleEmail,
          email_confirm: true,
          user_metadata: {
            full_name: idPayload.name || '',
            name: idPayload.name || '',
            avatar_url: idPayload.picture || '',
            provider: 'google',
          },
        });
        linkRes = await admin.auth.admin.generateLink({
          type: 'magiclink',
          email: googleEmail,
        });
      }

      const tokenHash = linkRes.data?.properties?.hashed_token;
      if (tokenHash) {
        const verifyRes = await supabase.auth.verifyOtp({
          token_hash: tokenHash,
          type: 'magiclink',
        });
        if (!verifyRes.error && verifyRes.data.session) {
          activeSession = {
            access_token: verifyRes.data.session.access_token,
            refresh_token: verifyRes.data.session.refresh_token,
          };
        }
      }
    }

    if (!activeSession) {
      const errMsg = idTokenRes.error?.message || 'Could not establish your Clover session.';
      return redirectError(origin, payload, errMsg);
    }

    // Mobile: hand session tokens cleanly back to `clovermobile://auth/callback`
    if (payload.target === 'mobile' && isAllowedMobileRedirect(payload.mobileRedirect)) {
      const hash = new URLSearchParams({
        access_token: activeSession.access_token,
        refresh_token: activeSession.refresh_token,
      }).toString();
      return NextResponse.redirect(`${payload.mobileRedirect}#${hash}`);
    }

    // Desktop / Web: SSR cookies are already set on this origin — redirect straight into Dashboard
    return NextResponse.redirect(new URL('/dashboard', origin));
  } catch (err) {
    console.error('[Google SSO Callback] error:', err);
    return redirectError(origin, payload, 'Unable to complete Google sign-in. Please try again.');
  }
}
