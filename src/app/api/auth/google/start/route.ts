export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { buildDirectGoogleAuthUrl, GoogleSsoTarget } from '@/lib/google-sso';

/**
 * GET /api/auth/google/start?target=mobile&redirect=clovermobile://auth/callback
 * Returns a direct `https://accounts.google.com/o/oauth2/v2/auth` URL so Mobile & Desktop
 * go directly to Google instead of showing a `*.supabase.co` URL.
 */
export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const rawTarget = (url.searchParams.get('target') || 'mobile').toLowerCase();
  const target: GoogleSsoTarget =
    rawTarget === 'desktop' ? 'desktop' : rawTarget === 'web' ? 'web' : 'mobile';
  const mobileRedirect = url.searchParams.get('redirect');
  const origin = `${url.protocol}//${url.host}`;

  const result = buildDirectGoogleAuthUrl({ origin, target, mobileRedirect });
  if (!result.url) {
    return NextResponse.json(
      { success: false, error: result.error || 'Unable to start Google sign-in.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  return NextResponse.json(
    { success: true, url: result.url },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  );
}
