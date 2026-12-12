import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import Constants from 'expo-constants';
import { AuthUser } from '../types';
import { cloverApi } from '../services/api/cloverApi';
import {
  getSupabaseClient,
  isSupabaseConfigured,
  signInWithGoogleOAuth,
} from '../services/api/supabaseClient';
import { registerForPushNotificationsAsync } from '../services/notifications/pushService';
import { clearCachedStudioSnapshot } from '../services/storage/localCache';

interface AuthContextValue {
  user: AuthUser | null;
  isHydrating: boolean;
  isConfigured: boolean;
  pushToken: string | null;
  needsOnboardingWizard: boolean;
  markWizardDone: () => void;
  signInWithEmail: (email: string, password: string) => Promise<{ error: string | null }>;
  signUpWithEmail: (params: {
    fullName: string;
    studioName: string;
    email: string;
    password: string;
  }) => Promise<{ error: string | null; requiresEmailConfirmation?: boolean }>;
  signInWithGoogle: () => Promise<{ error: string | null }>;
  resetPassword: (email: string) => Promise<{ error: string | null }>;
  enablePushNotifications: () => Promise<{ status: 'granted' | 'denied' | 'simulator' }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function mapSupabaseUser(raw: any): AuthUser | null {
  if (!raw?.id) return null;
  return {
    id: raw.id,
    email: raw.email || '',
    fullName: raw.user_metadata?.full_name || raw.user_metadata?.name || undefined,
  };
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isHydrating, setIsHydrating] = useState(true);
  const [pushToken, setPushToken] = useState<string | null>(null);
  const [needsOnboardingWizard, setNeedsOnboardingWizard] = useState(false);

  const configured = isSupabaseConfigured();

  useEffect(() => {
    if (!configured) {
      setIsHydrating(false);
      return;
    }

    const supabase = getSupabaseClient();
    let active = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        setUser(mapSupabaseUser(data.session?.user));
        setIsHydrating(false);
      })
      .catch(() => {
        if (active) setIsHydrating(false);
      });

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setUser(mapSupabaseUser(session?.user));
    });

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, [configured]);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    try {
      const supabase = getSupabaseClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) return { error: error.message };
      setNeedsOnboardingWizard(false);
      return { error: null };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Unable to sign in.' };
    }
  }, []);

  const signUpWithEmail = useCallback(
    async (params: {
      fullName: string;
      studioName: string;
      email: string;
      password: string;
    }) => {
      try {
        const supabase = getSupabaseClient();
        const trimmedName = params.fullName.trim();
        const nameParts = trimmedName.split(/\s+/);
        const firstName = nameParts[0] || '';
        const lastName = nameParts.slice(1).join(' ');

        const { data, error } = await supabase.auth.signUp({
          email: params.email.trim(),
          password: params.password,
          options: {
            data: {
              full_name: trimmedName,
              studio_name: params.studioName.trim(),
            },
          },
        });

        if (error) {
          return { error: error.message };
        }

        // If Supabase returned an active session immediately, provision workspace & launch setup wizard
        if (data.session?.user) {
          setUser(mapSupabaseUser(data.session.user));
          setNeedsOnboardingWizard(true);
          try {
            await cloverApi.updateOnboarding({
              companyName: params.studioName.trim(),
              firstName,
              lastName,
              contactEmail: params.email.trim(),
              wizardCompleted: false,
            });
          } catch {
            // Non-blocking: wizard step 1 will persist again cleanly
          }
          return { error: null, requiresEmailConfirmation: false };
        }

        return { error: null, requiresEmailConfirmation: true };
      } catch (err) {
        return { error: err instanceof Error ? err.message : 'Unable to create account.' };
      }
    },
    []
  );

  const signInWithGoogle = useCallback(async () => {
    const res = await signInWithGoogleOAuth();
    return res;
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    const trimmed = email.trim();
    if (!trimmed) {
      return { error: 'Enter your email address to receive reset instructions.' };
    }
    try {
      const supabase = getSupabaseClient();
      const baseUrl = (
        process.env.EXPO_PUBLIC_CLOVER_API_URL ||
        (Constants.expoConfig?.extra?.cloverApiUrl as string | undefined) ||
        'https://clover-crm.vercel.app'
      ).replace(/\/+$/, '');

      const { error } = await supabase.auth.resetPasswordForEmail(trimmed, {
        redirectTo: `${baseUrl}/auth/confirm?next=/dashboard/settings`,
      });
      if (error) return { error: error.message };
      return { error: null };
    } catch (err) {
      return {
        error: err instanceof Error ? err.message : 'Unable to send password reset email.',
      };
    }
  }, []);

  const enablePushNotifications = useCallback(async () => {
    try {
      const res = await registerForPushNotificationsAsync();
      if (res.token) setPushToken(res.token);
      return { status: res.status };
    } catch {
      return { status: 'denied' as const };
    }
  }, []);

  const markWizardDone = useCallback(() => {
    setNeedsOnboardingWizard(false);
  }, []);

  const signOut = useCallback(async () => {
    const currentId = user?.id;
    try {
      if (pushToken) {
        await cloverApi.unregisterPushToken(pushToken).catch(() => {});
      }
      if (configured) {
        await getSupabaseClient().auth.signOut();
      }
      if (currentId) {
        await clearCachedStudioSnapshot(currentId);
      }
    } finally {
      setPushToken(null);
      setNeedsOnboardingWizard(false);
      setUser(null);
    }
  }, [configured, pushToken, user?.id]);

  return (
    <AuthContext.Provider
      value={{
        user,
        isHydrating,
        isConfigured: configured,
        pushToken,
        needsOnboardingWizard,
        markWizardDone,
        signInWithEmail,
        signUpWithEmail,
        signInWithGoogle,
        resetPassword,
        enablePushNotifications,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
