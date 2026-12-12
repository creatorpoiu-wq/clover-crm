import React, { useState } from 'react';
import {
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
import { SetupChecklistCard } from '../../components/SetupChecklistCard';
import { StatusBadge } from '../../components/StatusBadge';
import { useSetupChecklist } from '../../hooks/useSetupChecklist';
import { RootStackParamList } from '../../navigation/types';
import { getCloverApiBaseUrl } from '../../services/api/client';
import { useAuth } from '../../store/AuthContext';
import { useStudioData } from '../../store/StudioDataContext';
import { ChecklistDeepLink } from '../../types';
import { colors, radius, spacing, touchTarget, typography } from '../../theme/tokens';

type Props = NativeStackScreenProps<RootStackParamList, 'Settings'>;

export const SettingsScreen: React.FC<Props> = ({ navigation }) => {
  const { user, pushToken, enablePushNotifications, signOut } = useAuth();
  const { onboarding, lastSyncedAt } = useStudioData();
  const {
    items,
    completedCount,
    totalCount,
    percent,
    isAllComplete,
    isSnoozedOnHome,
    unsnoozeOnHome,
  } = useSetupChecklist();
  const [pushStatus, setPushStatus] = useState<string | null>(null);

  const handleChecklistDeepLink = (deepLink: ChecklistDeepLink) => {
    if (deepLink === 'CompanyInfo') {
      navigation.navigate('CompanyInfo', { fromWizard: false });
    } else if (deepLink === 'Integrations') {
      navigation.navigate('Integrations', { fromWizard: false });
    } else if (deepLink === 'ContractsSetup') {
      void WebBrowser.openBrowserAsync(`${getCloverApiBaseUrl()}/dashboard/questionnaire`);
    } else if (deepLink === 'PackagesSetup') {
      void WebBrowser.openBrowserAsync(`${getCloverApiBaseUrl()}/dashboard/forms`);
    }
  };

  const handleEnablePush = async () => {
    const res = await enablePushNotifications();
    if (res.status === 'granted') {
      setPushStatus('Push alerts active for new inquiries, signed contracts & shoot reminders.');
    } else if (res.status === 'simulator') {
      setPushStatus('Push tokens require a physical iPhone or Android device.');
    } else {
      setPushStatus('Notifications permission denied. Enable in system Settings.');
    }
  };

  const confirmSignOut = () => {
    Alert.alert('Sign out of Clover?', 'Your local cache will be cleared from this device.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: () => void signOut() },
    ]);
  };

  return (
    <ScreenContainer>
      <View style={styles.topBar}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={20} color={colors.ink} />
        </TouchableOpacity>
        <Text style={styles.topTitle}>Settings</Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Full Persistent Setup Checklist (Always Accessible Until 100% Completed) */}
        {!isAllComplete ? (
          <View>
            <SetupChecklistCard
              completedCount={completedCount}
              totalCount={totalCount}
              percent={percent}
              items={items}
              onPressItem={handleChecklistDeepLink}
              compact={false}
            />
            {isSnoozedOnHome ? (
              <TouchableOpacity
                style={styles.restoreBanner}
                onPress={() => void unsnoozeOnHome()}
              >
                <Text style={styles.restoreText}>
                  Setup reminder is snoozed on Home · Tap to show again
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : (
          <View style={styles.completeCard}>
            <Ionicons name="checkmark-circle" size={20} color={colors.mint} />
            <Text style={styles.completeText}>Studio setup 100% complete</Text>
          </View>
        )}

        <Text style={[typography.microLabel, styles.sectionLabel]}>WORKSPACE</Text>
        <View style={styles.group}>
          <TouchableOpacity
            style={styles.row}
            onPress={() => navigation.navigate('CompanyInfo', { fromWizard: false })}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Company Info</Text>
              <Text style={typography.caption}>
                {onboarding?.profile.companyName || 'Not set'} ·{' '}
                {onboarding?.profile.currency || 'USD'}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.subtle} />
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity
            style={styles.row}
            onPress={() => navigation.navigate('Integrations', { fromWizard: false })}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Integrations (Gmail, Payments, Galleries)</Text>
              <Text style={typography.caption}>
                {onboarding?.profile.integrations.gmailConnected
                  ? 'Google / Gmail Connected'
                  : 'Gmail not connected'}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.subtle} />
          </TouchableOpacity>
        </View>

        <Text style={[typography.microLabel, styles.sectionLabel]}>PUSH NOTIFICATIONS</Text>
        <View style={styles.pushCard}>
          <View style={styles.pushTop}>
            <Text style={styles.rowTitle}>Instant Studio Alerts</Text>
            <StatusBadge label={pushToken ? 'Active' : 'Off'} tone={pushToken ? 'mint' : 'neutral'} />
          </View>
          <Text style={typography.caption}>
            Get alerted for incoming inquiries, signed contracts/proposals, and upcoming shoots.
          </Text>
          {pushStatus ? <Text style={styles.pushStatus}>{pushStatus}</Text> : null}
          <TouchableOpacity style={styles.pushBtn} onPress={() => void handleEnablePush()}>
            <Text style={styles.pushBtnText}>
              {pushToken ? 'Refresh Push Registration' : 'Enable Push Notifications'}
            </Text>
          </TouchableOpacity>
        </View>

        <Text style={[typography.microLabel, styles.sectionLabel]}>ACCOUNT</Text>
        <View style={styles.group}>
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>{user?.email}</Text>
              <Text style={typography.caption}>
                {lastSyncedAt
                  ? `Last synced ${new Date(lastSyncedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`
                  : 'Connected to Clover'}
              </Text>
            </View>
          </View>
        </View>

        <TouchableOpacity style={styles.signOutBtn} onPress={confirmSignOut}>
          <Text style={styles.signOutText}>Sign Out</Text>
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
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.ink,
  },
  scroll: {
    padding: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  restoreBanner: {
    marginTop: -spacing.sm,
    marginBottom: spacing.lg,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
  },
  restoreText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.mint,
  },
  completeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.mintSoft,
    borderWidth: 1,
    borderColor: colors.mintBorder,
    marginBottom: spacing.lg,
  },
  completeText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.mint,
  },
  sectionLabel: {
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  group: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    overflow: 'hidden',
    marginBottom: spacing.md,
  },
  row: {
    minHeight: 60,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  rowTitle: {
    fontSize: 14.5,
    fontWeight: '600',
    color: colors.ink,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginHorizontal: spacing.lg,
  },
  pushCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  pushTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pushStatus: {
    fontSize: 12.5,
    color: colors.mint,
    fontWeight: '600',
  },
  pushBtn: {
    marginTop: spacing.xs,
    minHeight: touchTarget.minHeight,
    borderRadius: radius.pill,
    backgroundColor: colors.mintSoft,
    borderWidth: 1,
    borderColor: colors.mintBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pushBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.mint,
  },
  signOutBtn: {
    marginTop: spacing.lg,
    minHeight: 50,
    borderRadius: radius.pill,
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signOutText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.danger,
  },
});
