import { createClient, SupabaseClient } from '@supabase/supabase-js';
import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import { secureStorageAdapter } from '../storage/secureStorage';

WebBrowser.maybeCompleteAuthSession();

const SUPABASE_URL = (process.env.EXPO_PUBLIC_SUPABASE_URL || '').trim();
const SUPABASE_ANON_KEY = (process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '').trim();

export function isSupabaseConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

let clientSingleton: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient {
  if (!clientSingleton) {
    if (!isSupabaseConfigured()) {
      throw new Error(
        'Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_ANON_KEY in mobile/.env.'
      );
    }
    clientSingleton = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        storage: secureStorageAdapter,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    });
  }
  return clientSingleton;
}

export async function getAccessToken(): Promise<string | null> {
  if (!isSupabaseConfigured()) return null;
  const { data } = await getSupabaseClient().auth.getSession();
  return data.session?.access_token ?? null;
}

/**
 * Initiates Google SSO via Supabase OAuth in a native ASWebAuthenticationSession / Custom Tabs sheet
 * and exchanges the returned PKCE/implicit tokens into secure mobile session storage.
 */
export async function signInWithGoogleOAuth(): Promise<{ error: string | null }> {
  try {
    const supabase = getSupabaseClient();
    const redirectTo = AuthSession.makeRedirectUri({
      scheme: 'clovermobile',
      path: 'auth/callback',
    });

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
        skipBrowserRedirect: true,
      },
    });

    if (error || !data?.url) {
      return { error: error?.message || 'Unable to start Google sign-in.' };
    }

    const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
    if (result.type !== 'success' || !result.url) {
      return { error: result.type === 'cancel' ? 'Sign-in cancelled.' : 'Google sign-in failed.' };
    }

    // Handle either PKCE ?code=... or implicit #access_token=... callback
    const urlObj = new URL(result.url);
    const code = urlObj.searchParams.get('code');
    if (code) {
      const { error: exchangeErr } = await supabase.auth.exchangeCodeForSession(code);
      if (exchangeErr) return { error: exchangeErr.message };
      return { error: null };
    }

    const hashParams = new URLSearchParams(urlObj.hash.replace(/^#/, ''));
    const accessToken = hashParams.get('access_token');
    const refreshToken = hashParams.get('refresh_token');
    if (accessToken && refreshToken) {
      const { error: sessionErr } = await supabase.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      });
      if (sessionErr) return { error: sessionErr.message };
      return { error: null };
    }

    return { error: 'Could not complete Google authentication session.' };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : 'Google sign-in failed unexpectedly.',
    };
  }
}
