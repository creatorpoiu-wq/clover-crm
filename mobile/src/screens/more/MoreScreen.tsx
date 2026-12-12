import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { ScreenContainer } from '../../components/ScreenContainer';
import { StatusBadge } from '../../components/StatusBadge';
import { useSetupChecklist } from '../../hooks/useSetupChecklist';
import { RootStackParamList } from '../../navigation/types';
import { useStudioData } from '../../store/StudioDataContext';
import { colors, radius, spacing, touchTarget, typography } from '../../theme/tokens';

export const MoreScreen: React.FC = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { onboarding, contacts, financeSnapshot } = useStudioData();
  const { completedCount, totalCount, isAllComplete } = useSetupChecklist();
  const currency = onboarding?.profile.currency || 'USD';

  const rows: {
    icon: keyof typeof Ionicons.glyphMap;
    title: string;
    subtitle: string;
    badge?: string;
    onPress: () => void;
  }[] = [
    {
      icon: 'people-outline',
      title: 'Contacts Directory',
      subtitle: `${contacts.length} leads & clients · 1-tap Call, SMS, WhatsApp`,
      onPress: () => navigation.navigate('Contacts'),
    },
    {
      icon: 'wallet-outline',
      title: 'Finance & Expenses',
      subtitle: `Net margin ${currency} ${financeSnapshot.netMargin.toLocaleString()} · Log studio expenses`,
      onPress: () => navigation.navigate('Finance'),
    },
    {
      icon: 'business-outline',
      title: 'Company Info & Branding',
      subtitle: onboarding?.profile.companyName || 'Studio name, currency & location',
      onPress: () => navigation.navigate('CompanyInfo', { fromWizard: false }),
    },
    {
      icon: 'extension-puzzle-outline',
      title: 'Integrations',
      subtitle: onboarding?.profile.integrations.gmailConnected
        ? 'Gmail connected · Manage payments & galleries'
        : 'Connect Gmail, Calendar, Stripe/Square & Pixieset',
      onPress: () => navigation.navigate('Integrations', { fromWizard: false }),
    },
    {
      icon: 'settings-outline',
      title: 'Settings & Setup Checklist',
      subtitle: 'Push alerts, onboarding checklist & account',
      badge: isAllComplete ? undefined : `${completedCount}/${totalCount}`,
      onPress: () => navigation.navigate('Settings'),
    },
  ];

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={typography.screenTitle}>More</Text>
        <Text style={styles.subtitle}>
          {onboarding?.profile.companyName || 'Clover Studio Workspace'}
        </Text>

        <View style={styles.list}>
          {rows.map((row) => (
            <TouchableOpacity
              key={row.title}
              style={styles.row}
              onPress={row.onPress}
              activeOpacity={0.76}
            >
              <View style={styles.iconBox}>
                <Ionicons name={row.icon} size={20} color={colors.mint} />
              </View>
              <View style={styles.rowBody}>
                <Text style={typography.cardTitle}>{row.title}</Text>
                <Text style={typography.caption} numberOfLines={1}>
                  {row.subtitle}
                </Text>
              </View>
              {row.badge ? <StatusBadge label={row.badge} tone="amber" /> : null}
              <Ionicons name="chevron-forward" size={18} color={colors.subtle} />
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  scroll: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: 110,
  },
  subtitle: {
    fontSize: 13.5,
    color: colors.muted,
    marginTop: 4,
    marginBottom: spacing.xl,
  },
  list: {
    gap: spacing.md,
  },
  row: {
    minHeight: touchTarget.minHeight + 20,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    backgroundColor: colors.mintSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowBody: {
    flex: 1,
  },
});
