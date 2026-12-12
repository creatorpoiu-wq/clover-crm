import { createClient, SupabaseClient } from '@supabase/supabase-js';
import * as AuthSession from 'expo-auth-session';
import Constants from 'expo-constants';
import * as WebBrowser from 'expo-web-browser';
import { secureStorageAdapter } from '../storage/secureStorage';

WebBrowser.maybeCompleteAuthSession();

const SUPABASE_URL = (process.env.EXPO_PUBLIC_SUPABASE_URL || '').trim();
const SUPABASE_ANON_KEY = (process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '').trim();
const CLOVER_API_URL = (
  process.env.EXPO_PUBLIC_CLOVER_API_URL ||
  (Constants.expoConfig?.extra?.cloverApiUrl as string | undefined) ||
  'https://clover-crm.vercel.app'
)
  .trim()
  .replace(/\/+$/, '');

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
 * Initiates direct Google Sign-In (`https://accounts.google.com/o/oauth2/v2/auth`) via Clover's
 * server OAuth bridge so the iOS/Android auth sheet goes directly to Google rather than `*.supabase.co`.
 */
export async function signInWithGoogleOAuth(): Promise<{ error: string | null }> {
  try {
    const supabase = getSupabaseClient();
    const redirectTo = AuthSession.makeRedirectUri({
      scheme: 'clovermobile',
      path: 'auth/callback',
    });

    // Request direct `https://accounts.google.com/o/oauth2/v2/auth` URL from Clover backend
    const startRes = await fetch(
      `${CLOVER_API_URL}/api/auth/google/start?target=mobile&redirect=${encodeURIComponent(redirectTo)}`,
      {
        method: 'GET',
        headers: { Accept: 'application/json' },
      }
    );

    const startData = (await startRes.json().catch(() => ({}))) as {
      success?: boolean;
      url?: string;
      error?: string;
    };

    if (!startRes.ok || !startData?.success || !startData?.url) {
      return { error: startData?.error || 'Unable to start Google sign-in.' };
    }

    const result = await WebBrowser.openAuthSessionAsync(startData.url, redirectTo);
    if (result.type !== 'success' || !result.url) {
      return { error: result.type === 'cancel' ? 'Sign-in cancelled.' : 'Google sign-in failed.' };
    }

    const urlObj = new URL(result.url);
    const returnedError = urlObj.searchParams.get('error');
    if (returnedError) {
      return { error: returnedError };
    }

    // Exchange session tokens returned from Clover's verified Google callback into secure storage
    const hashParams = new URLSearchParams(urlObj.hash.replace(/^#/, ''));
    const accessToken =
      hashParams.get('access_token') || urlObj.searchParams.get('access_token');
    const refreshToken =
      hashParams.get('refresh_token') || urlObj.searchParams.get('refresh_token');

    if (accessToken && refreshToken) {
      const { error: sessionErr } = await supabase.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      });
      if (sessionErr) return { error: sessionErr.message };
      return { error: null };
    }

    const code = urlObj.searchParams.get('code');
    if (code) {
      const { error: exchangeErr } = await supabase.auth.exchangeCodeForSession(code);
      if (exchangeErr) return { error: exchangeErr.message };
      return { error: null };
    }

    return { error: 'Could not complete Google authentication session.' };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : 'Google sign-in failed unexpectedly.',
    };
  }
}
