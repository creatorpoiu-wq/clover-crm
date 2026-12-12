import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { AuthForm } from '../../components/auth/AuthForm';
import { CloverLogo } from '../../components/auth/CloverLogo';
import { ScreenContainer } from '../../components/ScreenContainer';
import { AuthStackParamList } from '../../navigation/types';
import { useAuth } from '../../store/AuthContext';
import { colors, spacing, typography } from '../../theme/tokens';

type Props = NativeStackScreenProps<AuthStackParamList, 'Login'>;

/**
 * Clean, photo-free editorial Login screen on Clover's warm ivory canvas (#FAF9F6).
 */
export const LoginScreen: React.FC<Props> = ({ navigation }) => {
  const { signInWithEmail, signInWithGoogle, resetPassword, isConfigured } = useAuth();

  return (
    <ScreenContainer keyboardAvoiding edges={['top', 'bottom', 'left', 'right']}>
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.inner}>
          <View style={styles.headerBlock}>
            <CloverLogo variant="brand" size="md" layout="horizontal" />
            <Text style={styles.heading}>Welcome back</Text>
            <Text style={styles.subtitle}>
              Sign in to manage inquiries, shoots, client galleries, and bookings.
            </Text>
          </View>

          <AuthForm
            isConfigured={isConfigured}
            onSignIn={signInWithEmail}
            onGoogleSignIn={signInWithGoogle}
            onResetPassword={resetPassword}
            onCreateAccount={() => navigation.navigate('SignUp')}
          />
        </View>
      </ScrollView>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.xxl,
    paddingTop: spacing.xxxl,
    paddingBottom: spacing.xxxl,
  },
  inner: {
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
  },
  headerBlock: {
    marginBottom: spacing.xxl + 4,
  },
  heading: {
    ...typography.heroTitle,
    fontSize: 28,
    marginTop: spacing.xxl,
  },
  subtitle: {
    fontSize: 14.5,
    lineHeight: 21,
    color: colors.muted,
    marginTop: spacing.xs + 2,
  },
});
