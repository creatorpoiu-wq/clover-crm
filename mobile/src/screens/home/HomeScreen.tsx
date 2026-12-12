import React from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as WebBrowser from 'expo-web-browser';
import { Ionicons } from '@expo/vector-icons';
import { EmptyState } from '../../components/EmptyState';
import { OfflineBanner } from '../../components/OfflineBanner';
import { ScreenContainer } from '../../components/ScreenContainer';
import { SetupChecklistCard } from '../../components/SetupChecklistCard';
import { StatusBadge, toneForStageOrService } from '../../components/StatusBadge';
import { useSetupChecklist } from '../../hooks/useSetupChecklist';
import { RootStackParamList } from '../../navigation/types';
import { formatMessagePreview, isOutboundSender } from '../../services/api/cloverApi';
import { getCloverApiBaseUrl } from '../../services/api/client';
import { useStudioData } from '../../store/StudioDataContext';
import { ChecklistDeepLink } from '../../types';
import { colors, radius, spacing, touchTarget, typography } from '../../theme/tokens';

interface HomeScreenProps {
  onOpenQuickAction: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({ onOpenQuickAction }) => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const {
    onboarding,
    inquiries,
    calendarEvents,
    notifications,
    isRefreshing,
    offlineError,
    refreshAll,
  } = useStudioData();
  const {
    items,
    completedCount,
    totalCount,
    percent,
    showHomeCard,
    snoozeForDays,
  } = useSetupChecklist();

  const studioName = onboarding?.profile.companyName || 'Clover Studio';
  const pendingInquiries = [...inquiries]
    .filter(
      (inq) =>
        inq.Pipeline_Stage !== 'Booked' &&
        inq.Pipeline_Stage !== 'Lost/Archived' &&
        !isOutboundSender(inq.Last_Contact_By, onboarding?.profile.companyName, inq.Message)
    )
    .sort((a, b) => {
      const tA = a.Last_Contact_Date ? new Date(a.Last_Contact_Date).getTime() : 0;
      const tB = b.Last_Contact_Date ? new Date(b.Last_Contact_Date).getTime() : 0;
      return tB - tA || b.Inquiry_ID - a.Inquiry_ID;
    });

  const todayStr = new Date().toISOString().split('T')[0];
  const upcomingEvents = calendarEvents
    .filter((ev) => (ev.Event_Date || '') >= todayStr)
    .sort((a, b) => (a.Event_Date || '').localeCompare(b.Event_Date || ''));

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

  return (
    <ScreenContainer>
      <OfflineBanner message={offlineError} onRetry={() => void refreshAll(true)} />

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => void refreshAll(true)}
            tintColor={colors.mint}
          />
        }
      >
        {/* Editorial Studio Header */}
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={typography.microLabel}>STUDIO OVERVIEW</Text>
            <Text style={typography.heroTitle} numberOfLines={1}>
              {studioName}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.plusBtn}
            onPress={onOpenQuickAction}
            accessibilityLabel="Quick studio action"
            activeOpacity={0.85}
          >
            <Ionicons name="add" size={24} color={colors.white} />
          </TouchableOpacity>
        </View>

        {/* Persistent, Dismissible Setup Checklist Reminder */}
        {showHomeCard ? (
          <SetupChecklistCard
            completedCount={completedCount}
            totalCount={totalCount}
            percent={percent}
            items={items}
            onPressItem={handleChecklistDeepLink}
            onSnooze={() => void snoozeForDays(3)}
            compact
          />
        ) : null}

        {/* Key Studio Counters */}
        <View style={styles.counterRow}>
          <TouchableOpacity
            style={styles.counterCard}
            onPress={() => navigation.navigate('MainTabs', { screen: 'InboxTab' })}
            activeOpacity={0.78}
          >
            <Text style={typography.microLabel}>PENDING INQUIRIES</Text>
            <Text style={styles.counterValue}>{pendingInquiries.length}</Text>
            <Text style={styles.counterHint}>Tap to triage</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.counterCard}
            onPress={() => navigation.navigate('MainTabs', { screen: 'ProjectsTab' })}
            activeOpacity={0.78}
          >
            <Text style={typography.microLabel}>UPCOMING SHOOTS</Text>
            <Text style={styles.counterValue}>{upcomingEvents.length}</Text>
            <Text style={styles.counterHint}>
              {upcomingEvents[0]?.Event_Date ? `Next: ${upcomingEvents[0].Event_Date}` : 'Calendar clear'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* 1-Tap Triage Cards */}
        <View style={styles.sectionHeader}>
          <Text style={typography.sectionTitle}>Needs Attention</Text>
          <TouchableOpacity
            onPress={() => navigation.navigate('MainTabs', { screen: 'InboxTab' })}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={styles.sectionAction}>View Inbox</Text>
          </TouchableOpacity>
        </View>

        {pendingInquiries.length === 0 ? (
          <EmptyState
            icon="checkmark-done-outline"
            title="All caught up"
            subtitle="No pending inquiries right now. Tap + to capture a new lead on the go."
            actionLabel="Add Lead"
            onAction={onOpenQuickAction}
          />
        ) : (
          <View style={styles.stack}>
            {pendingInquiries.slice(0, 4).map((inq) => (
              <TouchableOpacity
                key={inq.Inquiry_ID}
                style={styles.triageCard}
                onPress={() => navigation.navigate('ThreadDetail', { inquiry: inq })}
                activeOpacity={0.78}
              >
                <View style={styles.triageTop}>
                  <Text style={typography.cardTitle} numberOfLines={1}>
                    {inq.Contact_Name || 'New Inquiry'}
                  </Text>
                  <StatusBadge
                    label={inq.Service_Type || 'Inquiry'}
                    tone={toneForStageOrService(inq.Service_Type)}
                  />
                </View>
                <Text style={styles.triagePreview} numberOfLines={2}>
                  {formatMessagePreview(inq.Message)}
                </Text>
                <View style={styles.triageFoot}>
                  <Text style={styles.triageMeta}>
                    {inq.Event_Date ? `Date: ${inq.Event_Date}` : inq.Pipeline_Stage}
                  </Text>
                  <Text style={styles.replyCta}>Reply →</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Upcoming Shoots & Schedule */}
        <View style={[styles.sectionHeader, { marginTop: spacing.xxl }]}>
          <Text style={typography.sectionTitle}>Today &amp; Upcoming</Text>
        </View>

        {upcomingEvents.length === 0 ? (
          <View style={styles.mutedCard}>
            <Text style={typography.caption}>No upcoming shoots or consultations scheduled.</Text>
          </View>
        ) : (
          <View style={styles.stack}>
            {upcomingEvents.slice(0, 4).map((ev, idx) => (
              <View key={`${ev.Event_Type}-${ev.Inquiry_ID}-${idx}`} style={styles.scheduleRow}>
                <View style={styles.datePill}>
                  <Text style={styles.datePillText}>{ev.Event_Date.slice(5)}</Text>
                </View>
                <View style={styles.scheduleBody}>
                  <Text style={typography.cardTitle} numberOfLines={1}>
                    {ev.Contact_Name}
                  </Text>
                  <Text style={typography.caption} numberOfLines={1}>
                    {ev.Service_Type} · {ev.Pipeline_Stage}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Recent Studio Notifications */}
        <View style={[styles.sectionHeader, { marginTop: spacing.xxl }]}>
          <Text style={typography.sectionTitle}>Recent Activity</Text>
        </View>

        {notifications.length === 0 ? (
          <View style={styles.mutedCard}>
            <Text style={typography.caption}>No recent alerts or notifications.</Text>
          </View>
        ) : (
          <View style={styles.stack}>
            {notifications.slice(0, 4).map((n) => (
              <View key={n.id} style={styles.notifRow}>
                <View style={styles.notifDot} />
                <View style={styles.scheduleBody}>
                  <Text style={styles.notifTitle} numberOfLines={1}>
                    {n.title}
                  </Text>
                  <Text style={typography.caption} numberOfLines={2}>
                    {n.subtitle}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xl,
    gap: spacing.md,
  },
  headerText: {
    flex: 1,
  },
  plusBtn: {
    width: touchTarget.minWidth,
    height: touchTarget.minHeight,
    borderRadius: 23,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  counterRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.xxl,
  },
  counterCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  counterValue: {
    fontSize: 30,
    fontWeight: '700',
    color: colors.ink,
    marginTop: spacing.xs,
    letterSpacing: -0.6,
  },
  counterHint: {
    fontSize: 12,
    color: colors.mint,
    fontWeight: '600',
    marginTop: 4,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  sectionAction: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.mint,
  },
  stack: {
    gap: spacing.md,
  },
  triageCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  triageTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  triagePreview: {
    fontSize: 13.5,
    lineHeight: 19,
    color: colors.muted,
    marginTop: spacing.sm,
  },
  triageFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.surfaceMuted,
  },
  triageMeta: {
    fontSize: 12,
    color: colors.subtle,
    fontWeight: '500',
  },
  replyCta: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.mint,
  },
  mutedCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  scheduleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  datePill: {
    minWidth: 54,
    paddingVertical: 8,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.mintSoft,
    alignItems: 'center',
  },
  datePillText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.mint,
  },
  scheduleBody: {
    flex: 1,
  },
  notifRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  notifDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.mint,
    marginTop: 6,
  },
  notifTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.ink,
  },
});
