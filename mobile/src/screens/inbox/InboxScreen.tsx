import React, { useMemo, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { EmptyState } from '../../components/EmptyState';
import { OfflineBanner } from '../../components/OfflineBanner';
import { ScreenContainer } from '../../components/ScreenContainer';
import { StatusBadge, toneForStageOrService } from '../../components/StatusBadge';
import { RootStackParamList } from '../../navigation/types';
import { formatMessagePreview, isOutboundSender } from '../../services/api/cloverApi';
import { useStudioData } from '../../store/StudioDataContext';
import { InquiryItem } from '../../types';
import { colors, radius, spacing, touchTarget, typography } from '../../theme/tokens';

type FilterTab = 'all' | 'needs-reply' | 'forms';

function formatShortTime(dateStr?: string | null): string {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '';
  const diffMin = Math.floor((Date.now() - d.getTime()) / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return 'Yesterday';
  if (diffDay < 7) return `${diffDay}d`;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export const InboxScreen: React.FC = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { onboarding, inquiries, isRefreshing, offlineError, refreshAll } = useStudioData();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterTab>('all');
  const companyName = onboarding?.profile.companyName || '';

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    // Always sort newest message/email activity to the very top
    const sorted = [...inquiries].sort((a, b) => {
      const tA = a.Last_Contact_Date ? new Date(a.Last_Contact_Date).getTime() : 0;
      const tB = b.Last_Contact_Date ? new Date(b.Last_Contact_Date).getTime() : 0;
      return tB - tA || b.Inquiry_ID - a.Inquiry_ID;
    });

    return sorted.filter((item) => {
      const hasMsg = Boolean(item.Message && item.Message.trim().length > 0);
      const isReplied = !hasMsg || isOutboundSender(item.Last_Contact_By, companyName, item.Message);

      if (filter === 'needs-reply' && isReplied) {
        return false;
      }
      if (filter === 'forms') {
        if (!/submitted form|form submission/i.test(item.Message || '')) return false;
      }
      if (!q) return true;
      return (
        (item.Contact_Name || '').toLowerCase().includes(q) ||
        (item.Service_Type || '').toLowerCase().includes(q) ||
        (item.Message || '').toLowerCase().includes(q)
      );
    });
  }, [companyName, filter, inquiries, query]);

  const renderItem = ({ item }: { item: InquiryItem }) => {
    const hasMsg = Boolean(item.Message && item.Message.trim().length > 0);
    const isReplied = !hasMsg || isOutboundSender(item.Last_Contact_By, companyName, item.Message);
    const needsReply = hasMsg && !isReplied;
    const timeLabel = formatShortTime(item.Last_Contact_Date);

    return (
      <TouchableOpacity
        style={styles.threadCard}
        onPress={() => navigation.navigate('ThreadDetail', { inquiry: item })}
        activeOpacity={0.76}
      >
        <View style={styles.threadTop}>
          <View style={styles.nameRow}>
            {needsReply ? <View style={styles.unreadDot} /> : null}
            <Text style={typography.cardTitle} numberOfLines={1}>
              {item.Contact_Name || 'Unnamed Client'}
            </Text>
          </View>
          <View style={styles.topRight}>
            {timeLabel ? <Text style={styles.timeText}>{timeLabel}</Text> : null}
            <StatusBadge
              label={item.Service_Type || 'Inquiry'}
              tone={toneForStageOrService(item.Service_Type)}
            />
          </View>
        </View>

        <Text style={styles.snippet} numberOfLines={2}>
          {formatMessagePreview(item.Message)}
        </Text>

        <View style={styles.metaRow}>
          <Text style={typography.caption}>
            {item.Pipeline_Stage}
            {item.Event_Date ? ` · ${item.Event_Date}` : ''}
          </Text>
          {needsReply ? (
            <Text style={styles.needsReplyTag}>Needs Reply</Text>
          ) : hasMsg ? (
            <Text style={styles.repliedTag}>Replied</Text>
          ) : null}
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <Text style={typography.screenTitle}>Inbox &amp; Hub</Text>
        <Text style={typography.caption}>{inquiries.length} active client threads</Text>
      </View>

      <OfflineBanner message={offlineError} onRetry={() => void refreshAll(true)} />

      <View style={styles.searchWrap}>
        <Ionicons name="search-outline" size={18} color={colors.subtle} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search client, service, or message…"
          placeholderTextColor={colors.subtle}
          value={query}
          onChangeText={setQuery}
        />
        {query ? (
          <TouchableOpacity onPress={() => setQuery('')}>
            <Ionicons name="close-circle" size={18} color={colors.subtle} />
          </TouchableOpacity>
        ) : null}
      </View>

      <View style={styles.filterRow}>
        {(
          [
            { id: 'all', label: 'All' },
            { id: 'needs-reply', label: 'Needs Reply' },
            { id: 'forms', label: 'Forms' },
          ] as { id: FilterTab; label: string }[]
        ).map((tab) => (
          <TouchableOpacity
            key={tab.id}
            style={[styles.filterChip, filter === tab.id && styles.filterChipActive]}
            onPress={() => setFilter(tab.id)}
          >
            <Text style={[styles.filterText, filter === tab.id && styles.filterTextActive]}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => String(item.Inquiry_ID)}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => void refreshAll(true)}
            tintColor={colors.mint}
          />
        }
        ListEmptyComponent={
          <EmptyState
            icon="chatbubbles-outline"
            title="No matching conversations"
            subtitle="New client inquiries and Gmail replies will appear here."
          />
        }
      />
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginHorizontal: spacing.lg,
    marginTop: spacing.xs,
    paddingHorizontal: spacing.md,
    minHeight: touchTarget.minHeight,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchInput: {
    flex: 1,
    fontSize: 14.5,
    color: colors.ink,
  },
  filterRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  filterChip: {
    minHeight: 36,
    paddingHorizontal: spacing.md + 2,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    justifyContent: 'center',
  },
  filterChipActive: {
    backgroundColor: colors.ink,
    borderColor: colors.ink,
  },
  filterText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.muted,
  },
  filterTextActive: {
    color: colors.white,
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: 110,
    gap: spacing.md,
  },
  threadCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  threadTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
  },
  topRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  timeText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.subtle,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.mint,
  },
  snippet: {
    fontSize: 13.5,
    lineHeight: 19,
    color: colors.muted,
    marginTop: spacing.sm,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
  },
  needsReplyTag: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.mint,
  },
  repliedTag: {
    fontSize: 11.5,
    fontWeight: '600',
    color: colors.subtle,
  },
});
