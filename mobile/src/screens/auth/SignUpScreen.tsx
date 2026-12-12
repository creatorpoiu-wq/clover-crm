import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { CloverLogo } from '../../components/auth/CloverLogo';
import { ScreenContainer } from '../../components/ScreenContainer';
import { AuthStackParamList } from '../../navigation/types';
import { useAuth } from '../../store/AuthContext';
import { colors, radius, spacing, touchTarget, typography } from '../../theme/tokens';

type Props = NativeStackScreenProps<AuthStackParamList, 'SignUp'>;

export const SignUpScreen: React.FC<Props> = ({ navigation }) => {
  const { signUpWithEmail, signInWithGoogle } = useAuth();
  const [fullName, setFullName] = useState('');
  const [studioName, setStudioName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSignUp = async () => {
    if (!fullName.trim() || !studioName.trim() || !email.trim() || password.length < 6) {
      setError('Complete all fields (password must be at least 6 characters).');
      return;
    }
    setError(null);
    setSubmitting(true);
    const res = await signUpWithEmail({
      fullName,
      studioName,
      email,
      password,
    });
    setSubmitting(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    if (res.requiresEmailConfirmation) {
      Alert.alert(
        'Check your inbox',
        'We sent a verification link to your email. Confirm your account, then sign in to finish studio setup.',
        [{ text: 'Go to Sign In', onPress: () => navigation.navigate('Login') }]
      );
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setSubmitting(true);
    const res = await signInWithGoogle();
    setSubmitting(false);
    if (res.error) setError(res.error);
  };

  return (
    <ScreenContainer keyboardAvoiding>
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topRow}>
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => navigation.goBack()}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityLabel="Back to Sign In"
          >
            <Ionicons name="arrow-back" size={20} color={colors.ink} />
          </TouchableOpacity>
          <CloverLogo variant="brand" size="sm" />
        </View>

        <Text style={typography.heroTitle}>Create your studio</Text>
        <Text style={styles.subtitle}>
          Start managing inquiries, proposals, and client galleries in under a minute.
        </Text>

        {error ? (
          <View style={styles.errorBox}>
            <Ionicons name="alert-circle-outline" size={16} color={colors.danger} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        <TouchableOpacity
          style={styles.googleBtn}
          onPress={handleGoogle}
          disabled={submitting}
          activeOpacity={0.8}
        >
          <Ionicons name="logo-google" size={18} color={colors.ink} />
          <Text style={styles.googleBtnText}>Sign up with Google</Text>
        </TouchableOpacity>

        <View style={styles.dividerRow}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>or create with email</Text>
          <View style={styles.dividerLine} />
        </View>

        <Text style={styles.label}>Full Name</Text>
        <TextInput
          style={styles.input}
          placeholder="Chrishane Marx"
          placeholderTextColor={colors.subtle}
          value={fullName}
          onChangeText={setFullName}
        />

        <Text style={styles.label}>Studio / Business Name</Text>
        <TextInput
          style={styles.input}
          placeholder="C.R Marx Photography"
          placeholderTextColor={colors.subtle}
          value={studioName}
          onChangeText={setStudioName}
        />

        <Text style={styles.label}>Email Address</Text>
        <TextInput
          style={styles.input}
          placeholder="studio@yourdomain.com"
          placeholderTextColor={colors.subtle}
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />

        <Text style={styles.label}>Password</Text>
        <View style={styles.passwordWrap}>
          <TextInput
            style={styles.passwordInput}
            placeholder="At least 6 characters"
            placeholderTextColor={colors.subtle}
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            autoCorrect={false}
            value={password}
            onChangeText={setPassword}
          />
          <TouchableOpacity
            style={styles.toggleVisibilityBtn}
            onPress={() => setShowPassword((prev) => !prev)}
            accessibilityRole="button"
            accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
          >
            <Text style={styles.toggleVisibilityText}>
              {showPassword ? 'Hide' : 'Show'}
            </Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={[styles.primaryBtn, submitting && styles.disabledBtn]}
          onPress={handleSignUp}
          disabled={submitting}
          activeOpacity={0.85}
        >
          {submitting ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <Text style={styles.primaryBtnText}>Create Studio Workspace</Text>
          )}
        </TouchableOpacity>

        <View style={styles.footerRow}>
          <Text style={styles.footerText}>Already have an account?</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Login')}>
            <Text style={styles.footerLink}>Sign in</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 1,
    paddingHorizontal: spacing.xxl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subtitle: {
    fontSize: 14.5,
    lineHeight: 21,
    color: colors.muted,
    marginTop: spacing.xs,
    marginBottom: spacing.xl,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    color: colors.danger,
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
    gap: spacing.sm,
  },
  googleBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.ink,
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
  label: {
    ...typography.microLabel,
    marginBottom: 6,
    marginTop: spacing.md,
  },
  input: {
    minHeight: touchTarget.minHeight + 2,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md + 2,
    fontSize: 15,
    color: colors.ink,
  },
  passwordWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: touchTarget.minHeight + 2,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  passwordInput: {
    flex: 1,
    minHeight: touchTarget.minHeight + 2,
    paddingHorizontal: spacing.md + 2,
    fontSize: 15,
    color: colors.ink,
  },
  toggleVisibilityBtn: {
    minWidth: 56,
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
    marginTop: spacing.xxl,
    minHeight: 52,
    borderRadius: radius.pill,
    backgroundColor: colors.brandMint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledBtn: {
    opacity: 0.65,
  },
  primaryBtnText: {
    fontSize: 15.5,
    fontWeight: '700',
    color: colors.white,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginTop: spacing.xl,
  },
  footerText: {
    fontSize: 14,
    color: colors.muted,
  },
  footerLink: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.brandMint,
  },
});
