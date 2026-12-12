import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as WebBrowser from 'expo-web-browser';
import { Ionicons } from '@expo/vector-icons';
import { ScreenContainer } from '../../components/ScreenContainer';
import { StatusBadge } from '../../components/StatusBadge';
import { RootStackParamList } from '../../navigation/types';
import { cloverApi } from '../../services/api/cloverApi';
import { getCloverApiBaseUrl } from '../../services/api/client';
import { useAuth } from '../../store/AuthContext';
import { useStudioData } from '../../store/StudioDataContext';
import { colors, radius, spacing, touchTarget, typography } from '../../theme/tokens';

type Props = NativeStackScreenProps<RootStackParamList, 'Integrations'>;

export const IntegrationsStepScreen: React.FC<Props> = ({ navigation, route }) => {
  const fromWizard = Boolean(route.params?.fromWizard);
  const { markWizardDone } = useAuth();
  const { onboarding, updateOnboardingState, refreshAll } = useStudioData();
  const integrations = onboarding?.profile.integrations;

  const [busyId, setBusyId] = useState<string | null>(null);

  const handleConnectGmail = async () => {
    setBusyId('gmail');
    try {
      await WebBrowser.openBrowserAsync(cloverApi.getGmailOAuthUrl());
      await refreshAll(false);
    } catch {
      Alert.alert(
        'Gmail OAuth',
        'Complete Google sign-in in the browser window, then pull to refresh your studio.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleConnectPayments = async (provider: 'stripe' | 'square') => {
    setBusyId(provider);
    try {
      if (provider === 'square') {
        await WebBrowser.openBrowserAsync(`${getCloverApiBaseUrl()}/dashboard/settings`);
        await updateOnboardingState({ integrations: { enableSquare: true } });
      } else {
        await updateOnboardingState({ integrations: { stripeConnected: true } });
      }
    } catch (err) {
      Alert.alert(
        'Unable to update payment integration',
        err instanceof Error ? err.message : 'Please try again.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleConnectGalleryPlatform = async () => {
    setBusyId('pixieset');
    try {
      const next = !integrations?.galleryPlatformConnected;
      await updateOnboardingState({
        integrations: {
          galleryPlatformConnected: next,
          galleryPlatform: next ? 'Pixieset' : null,
        },
      });
    } catch (err) {
      Alert.alert(
        'Unable to update gallery integration',
        err instanceof Error ? err.message : 'Please try again.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const finishWizard = async (skippedGmail: boolean) => {
    setBusyId('finish');
    try {
      await updateOnboardingState({
        wizardCompleted: true,
        ...(skippedGmail && !integrations?.gmailConnected ? { skipStep: 'connect_gmail' } : {}),
      });
    } catch {
      // Allow entering app cleanly even offline
    } finally {
      setBusyId(null);
      markWizardDone();
      if (fromWizard) {
        navigation.reset({
          index: 0,
          routes: [{ name: 'MainTabs' }],
        });
      } else {
        navigation.goBack();
      }
    }
  };

  return (
    <ScreenContainer>
      <View style={styles.topBar}>
        {!fromWizard ? (
          <TouchableOpacity style={styles.iconBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={20} color={colors.ink} />
          </TouchableOpacity>
        ) : (
          <View style={styles.stepPill}>
            <Text style={styles.stepPillText}>Step 2 of 2</Text>
          </View>
        )}

        <TouchableOpacity
          style={styles.skipBtn}
          onPress={() => finishWizard(true)}
          disabled={busyId !== null}
        >
          <Text style={styles.skipText}>Skip for later</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={typography.heroTitle}>Connect your studio tools</Text>
        <Text style={styles.subtitle}>
          Connect any integration now or skip — unfinished items remain in your setup checklist.
        </Text>

        {/* Gmail & Google Calendar */}
        <View style={styles.card}>
          <View style={styles.cardTop}>
            <View style={styles.cardIcon}>
              <Ionicons name="mail-outline" size={22} color={colors.mint} />
            </View>
            <View style={styles.cardBody}>
              <View style={styles.cardTitleRow}>
                <Text style={styles.cardTitle}>Google / Gmail &amp; Calendar</Text>
                <StatusBadge
                  label={integrations?.gmailConnected ? 'Connected' : 'Recommended'}
                  tone={integrations?.gmailConnected ? 'mint' : 'amber'}
                />
              </View>
              <Text style={styles.cardDesc}>
                Pull client inquiries directly into Clover Inbox and sync upcoming shoots to Google
                Calendar.
              </Text>
            </View>
          </View>
          <TouchableOpacity
            style={integrations?.gmailConnected ? styles.secondaryBtn : styles.connectBtn}
            onPress={handleConnectGmail}
            disabled={busyId !== null}
          >
            {busyId === 'gmail' ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <Text
                style={
                  integrations?.gmailConnected ? styles.secondaryBtnText : styles.connectBtnText
                }
              >
                {integrations?.gmailConnected ? 'Reconnect Google Account' : 'Connect Gmail & Calendar'}
              </Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Payments (Stripe / Square) */}
        <View style={styles.card}>
          <View style={styles.cardTop}>
            <View style={styles.cardIcon}>
              <Ionicons name="card-outline" size={22} color={colors.mint} />
            </View>
            <View style={styles.cardBody}>
              <View style={styles.cardTitleRow}>
                <Text style={styles.cardTitle}>Payments &amp; Invoicing</Text>
                {integrations?.paymentsConnected ? (
                  <StatusBadge label="Connected" tone="mint" />
                ) : (
                  <StatusBadge label="Optional" tone="neutral" />
                )}
              </View>
              <Text style={styles.cardDesc}>
                Collect booking retainers and split invoice payments via Stripe or Square.
              </Text>
            </View>
          </View>
          <View style={styles.dualRow}>
            <TouchableOpacity
              style={[styles.secondaryBtn, styles.flexBtn]}
              onPress={() => handleConnectPayments('stripe')}
              disabled={busyId !== null}
            >
              <Text style={styles.secondaryBtnText}>
                {integrations?.paymentProvider === 'stripe' ? 'Stripe ✓' : 'Connect Stripe'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.secondaryBtn, styles.flexBtn]}
              onPress={() => handleConnectPayments('square')}
              disabled={busyId !== null}
            >
              <Text style={styles.secondaryBtnText}>
                {integrations?.paymentProvider === 'square' ? 'Square ✓' : 'Connect Square'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Galleries & Store (Pixieset) */}
        <View style={styles.card}>
          <View style={styles.cardTop}>
            <View style={styles.cardIcon}>
              <Ionicons name="images-outline" size={22} color={colors.mint} />
            </View>
            <View style={styles.cardBody}>
              <View style={styles.cardTitleRow}>
                <Text style={styles.cardTitle}>Pixieset / External Galleries</Text>
                <StatusBadge
                  label={integrations?.galleryPlatformConnected ? 'Linked' : 'Built-in Ready'}
                  tone={integrations?.galleryPlatformConnected ? 'mint' : 'neutral'}
                />
              </View>
              <Text style={styles.cardDesc}>
                Clover includes built-in Client Galleries &amp; Print Store, or link Pixieset for
                external delivery workflows.
              </Text>
            </View>
          </View>
          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={handleConnectGalleryPlatform}
            disabled={busyId !== null}
          >
            <Text style={styles.secondaryBtnText}>
              {integrations?.galleryPlatformConnected ? 'Disconnect Pixieset' : 'Link Pixieset'}
            </Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.primaryBtn}
          onPress={() => finishWizard(false)}
          disabled={busyId !== null}
          activeOpacity={0.85}
        >
          {busyId === 'finish' ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <Text style={styles.primaryBtnText}>
              {fromWizard ? 'Enter Clover Studio' : 'Done'}
            </Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.mintSoft,
    borderWidth: 1,
    borderColor: colors.mintBorder,
  },
  stepPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.mint,
  },
  skipBtn: {
    minHeight: touchTarget.minHeight,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
  },
  skipText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.muted,
  },
  scroll: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxxl + 16,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.muted,
    marginTop: spacing.xs,
    marginBottom: spacing.xl,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    gap: spacing.md,
  },
  cardTop: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  cardIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.mintSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBody: {
    flex: 1,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.ink,
  },
  cardDesc: {
    fontSize: 13,
    lineHeight: 19,
    color: colors.muted,
    marginTop: 4,
  },
  connectBtn: {
    minHeight: touchTarget.minHeight,
    borderRadius: radius.pill,
    backgroundColor: colors.mint,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  connectBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.white,
  },
  secondaryBtn: {
    minHeight: touchTarget.minHeight,
    borderRadius: radius.pill,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  secondaryBtnText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.ink,
  },
  dualRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  flexBtn: {
    flex: 1,
  },
  primaryBtn: {
    marginTop: spacing.md,
    minHeight: 52,
    borderRadius: radius.pill,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontSize: 15.5,
    fontWeight: '700',
    color: colors.white,
  },
});
