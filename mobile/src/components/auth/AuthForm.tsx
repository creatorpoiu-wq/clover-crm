import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing, touchTarget, typography } from '../../theme/tokens';

export interface AuthFormProps {
  isConfigured: boolean;
  onSignIn: (email: string, password: string) => Promise<{ error: string | null }>;
  onGoogleSignIn: () => Promise<{ error: string | null }>;
  onResetPassword: (email: string) => Promise<{ error: string | null }>;
  onCreateAccount: () => void;
}

/**
 * Editorial sign-in & password-reset form for Clover Mobile.
 * 44pt+ touch targets, keyboard navigation (Next/Done), inline Show/Hide toggle,
 * Clover brand-green CTA, and Google OAuth divider.
 */
export const AuthForm: React.FC<AuthFormProps> = ({
  isConfigured,
  onSignIn,
  onGoogleSignIn,
  onResetPassword,
  onCreateAccount,
}) => {
  const passwordInputRef = useRef<TextInput | null>(null);

  const [mode, setMode] = useState<'login' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);

  const busy = submitting || googleSubmitting;

  const handleLoginSubmit = async () => {
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError('Please enter your email address.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }
    setError(null);
    setSuccessMessage(null);
    setSubmitting(true);
    const res = await onSignIn(cleanEmail, password);
    setSubmitting(false);
    if (res.error) setError(res.error);
  };

  const handleForgotSubmit = async () => {
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError('Enter the email address associated with your studio account.');
      return;
    }
    setError(null);
    setSuccessMessage(null);
    setSubmitting(true);
    const res = await onResetPassword(cleanEmail);
    setSubmitting(false);
    if (res.error) {
      setError(res.error);
    } else {
      setSuccessMessage(
        `Password reset instructions were sent to ${cleanEmail}. Check your inbox to set a new password.`
      );
    }
  };

  const handleGooglePress = async () => {
    setError(null);
    setSuccessMessage(null);
    setGoogleSubmitting(true);
    const res = await onGoogleSignIn();
    setGoogleSubmitting(false);
    if (res.error) setError(res.error);
  };

  const switchMode = (next: 'login' | 'forgot') => {
    setMode(next);
    setError(null);
    setSuccessMessage(null);
  };

  return (
    <View style={styles.container}>
      {!isConfigured ? (
        <View style={styles.envWarning}>
          <Ionicons name="warning-outline" size={16} color={colors.amber} />
          <Text style={styles.envWarningText}>
            Configure EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in mobile/.env to
            connect your Clover workspace.
          </Text>
        </View>
      ) : null}

      {error ? (
        <View style={styles.errorBox} accessibilityRole="alert">
          <Ionicons name="alert-circle-outline" size={17} color={colors.danger} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {successMessage ? (
        <View style={styles.successBox} accessibilityRole="alert">
          <Ionicons name="checkmark-circle-outline" size={17} color={colors.brandMint} />
          <Text style={styles.successText}>{successMessage}</Text>
        </View>
      ) : null}

      {/* Email Address */}
      <View style={styles.fieldGroup}>
        <Text style={styles.label}>Email Address</Text>
        <TextInput
          style={styles.input}
          placeholder="studio@yourdomain.com"
          placeholderTextColor={colors.subtle}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType={mode === 'login' ? 'next' : 'send'}
          editable={!busy}
          value={email}
          onChangeText={(text) => {
            setEmail(text);
            if (error) setError(null);
          }}
          onSubmitEditing={() => {
            if (mode === 'login') {
              passwordInputRef.current?.focus();
            } else {
              void handleForgotSubmit();
            }
          }}
          accessibilityLabel="Email address"
        />
      </View>

      {mode === 'login' ? (
        <>
          {/* Password with inline Show / Hide toggle */}
          <View style={styles.fieldGroup}>
            <View style={styles.passwordLabelRow}>
              <Text style={styles.label}>Password</Text>
              <TouchableOpacity
                onPress={() => switchMode('forgot')}
                disabled={busy}
                style={styles.forgotTouch}
                hitSlop={{ top: 10, bottom: 10, left: 12, right: 6 }}
                accessibilityRole="button"
                accessibilityLabel="Forgot password"
              >
                <Text style={styles.forgotLink}>Forgot password?</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.passwordWrap}>
              <TextInput
                ref={passwordInputRef}
                style={styles.passwordInput}
                placeholder="Enter your password"
                placeholderTextColor={colors.subtle}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="password"
                textContentType="password"
                returnKeyType="done"
                editable={!busy}
                value={password}
                onChangeText={(text) => {
                  setPassword(text);
                  if (error) setError(null);
                }}
                onSubmitEditing={() => void handleLoginSubmit()}
                accessibilityLabel="Password"
              />
              <TouchableOpacity
                style={styles.toggleVisibilityBtn}
                onPress={() => setShowPassword((prev) => !prev)}
                disabled={busy}
                accessibilityRole="button"
                accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
              >
                <Text style={styles.toggleVisibilityText}>
                  {showPassword ? 'Hide' : 'Show'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Primary Clover Brand-Green Sign In CTA */}
          <TouchableOpacity
            style={[styles.primaryBtn, busy && styles.disabledBtn]}
            onPress={() => void handleLoginSubmit()}
            disabled={busy}
            activeOpacity={0.86}
            accessibilityRole="button"
            accessibilityLabel="Sign In"
          >
            {submitting ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator size="small" color={colors.white} />
                <Text style={styles.primaryBtnText}>Signing in...</Text>
              </View>
            ) : (
              <Text style={styles.primaryBtnText}>Sign In</Text>
            )}
          </TouchableOpacity>

          {/* Divider */}
          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>or continue with</Text>
            <View style={styles.dividerLine} />
          </View>

          {/* Continue with Google OAuth */}
          <TouchableOpacity
            style={[styles.googleBtn, busy && styles.disabledBtn]}
            onPress={() => void handleGooglePress()}
            disabled={busy}
            activeOpacity={0.82}
            accessibilityRole="button"
            accessibilityLabel="Continue with Google"
          >
            {googleSubmitting ? (
              <ActivityIndicator size="small" color={colors.ink} />
            ) : (
              <Ionicons name="logo-google" size={18} color={colors.ink} />
            )}
            <Text style={styles.googleBtnText}>
              {googleSubmitting ? 'Connecting Google...' : 'Continue with Google'}
            </Text>
          </TouchableOpacity>

          {/* Create Account footer */}
          <View style={styles.footerRow}>
            <Text style={styles.footerText}>New to Clover?</Text>
            <TouchableOpacity
              onPress={onCreateAccount}
              disabled={busy}
              style={styles.footerLinkBtn}
              hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel="Create studio account"
            >
              <Text style={styles.footerLink}>Create studio account</Text>
            </TouchableOpacity>
          </View>
        </>
      ) : (
        <>
          <Text style={styles.forgotHelper}>
            Enter your studio email above and we&apos;ll send a secure link to reset your password.
          </Text>

          <TouchableOpacity
            style={[styles.primaryBtn, busy && styles.disabledBtn]}
            onPress={() => void handleForgotSubmit()}
            disabled={busy}
            activeOpacity={0.86}
            accessibilityRole="button"
            accessibilityLabel="Send Reset Link"
          >
            {submitting ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator size="small" color={colors.white} />
                <Text style={styles.primaryBtnText}>Sending link...</Text>
              </View>
            ) : (
              <Text style={styles.primaryBtnText}>Send Reset Link</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.backToLoginBtn}
            onPress={() => switchMode('login')}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel="Back to Sign In"
          >
            <Ionicons name="arrow-back" size={15} color={colors.brandMint} />
            <Text style={styles.backToLoginText}>Back to Sign In</Text>
          </TouchableOpacity>
        </>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  envWarning: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.amberSoft,
    borderWidth: 1,
    borderColor: colors.amberBorder,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  envWarningText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 18,
    color: colors.amber,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 11,
    marginBottom: spacing.lg,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    color: colors.danger,
  },
  successBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.brandMintSoft,
    borderWidth: 1,
    borderColor: colors.brandMintBorder,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 11,
    marginBottom: spacing.lg,
  },
  successText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    color: colors.brandMintDark,
  },
  fieldGroup: {
    marginBottom: spacing.lg,
  },
  label: {
    ...typography.microLabel,
    marginBottom: 7,
  },
  passwordLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 7,
  },
  forgotTouch: {
    paddingVertical: 2,
  },
  forgotLink: {
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.brandMint,
  },
  input: {
    minHeight: touchTarget.minHeight + 4,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md + 2,
    fontSize: 15.5,
    color: colors.ink,
  },
  passwordWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: touchTarget.minHeight + 4,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  passwordInput: {
    flex: 1,
    minHeight: touchTarget.minHeight + 4,
    paddingHorizontal: spacing.md + 2,
    fontSize: 15.5,
    color: colors.ink,
  },
  toggleVisibilityBtn: {
    minWidth: 58,
    minHeight: touchTarget.minHeight + 2,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleVisibilityText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.muted,
  },
  primaryBtn: {
    marginTop: spacing.xs,
    minHeight: 52,
    borderRadius: radius.pill,
    backgroundColor: colors.brandMint,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#1E4D34',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.14,
    shadowRadius: 10,
    elevation: 2,
  },
  disabledBtn: {
    opacity: 0.65,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  primaryBtnText: {
    fontSize: 15.5,
    fontWeight: '700',
    color: colors.white,
    letterSpacing: 0.1,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginVertical: spacing.xl,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
  },
  dividerText: {
    fontSize: 12,
    color: colors.subtle,
    fontWeight: '500',
  },
  googleBtn: {
    minHeight: 50,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm + 2,
  },
  googleBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.ink,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginTop: spacing.xxl,
  },
  footerText: {
    fontSize: 14,
    color: colors.muted,
  },
  footerLinkBtn: {
    minHeight: 44,
    justifyContent: 'center',
  },
  footerLink: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.brandMint,
  },
  forgotHelper: {
    fontSize: 13.5,
    lineHeight: 20,
    color: colors.muted,
    marginBottom: spacing.lg,
  },
  backToLoginBtn: {
    marginTop: spacing.lg,
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  backToLoginText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.brandMint,
  },
});
