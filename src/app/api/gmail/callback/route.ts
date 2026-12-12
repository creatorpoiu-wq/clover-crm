export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { google } from 'googleapis';
import { createClient } from '@/utils/supabase/server';
import { GOOGLE_SSO_STATE_PREFIX, handleGoogleSsoCallback } from '@/lib/google-sso';

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const stateParam = url.searchParams.get('state');

  // Direct Google Sign-In for Clover Mobile & Desktop (reuses authorized Google redirect URI)
  if (stateParam && stateParam.startsWith(GOOGLE_SSO_STATE_PREFIX)) {
    return handleGoogleSsoCallback(req);
  }

  const supabase = await createClient();
  const code = url.searchParams.get('code');
  const stateCookie = req.cookies.get('gmail_oauth_state')?.value;

  if (!code) {
    return NextResponse.redirect(new URL('/dashboard/settings?error=NoCode', req.url));
  }

  if (!stateParam || !stateCookie || stateParam !== stateCookie) {
    return NextResponse.redirect(new URL('/dashboard/settings?error=InvalidState', req.url));
  }

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(new URL('/login', req.url));

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    return NextResponse.redirect(new URL('/dashboard/settings?error=NoConfig', req.url));
  }

  const REDIRECT_URI = `${url.protocol}//${url.host}/api/gmail/callback`;

  const oAuth2Client = new google.auth.OAuth2(
    clientId,
    clientSecret,
    REDIRECT_URI
  );

  try {
    const { tokens } = await oAuth2Client.getToken(code);
    
    if (tokens.refresh_token) {
      const { error } = await supabase
        .from('AppConfig')
        .update({ Google_Refresh_Token: tokens.refresh_token })
        .eq('user_id', user.id);

      if (error) throw error;
    }
    
    const res = NextResponse.redirect(new URL('/dashboard/settings?success=connected', req.url));
    res.cookies.delete('gmail_oauth_state');
    return res;
  } catch (error) {
    console.error("Error retrieving token", error);
    return NextResponse.redirect(new URL('/dashboard/settings?error=TokenError', req.url));
  }
}
