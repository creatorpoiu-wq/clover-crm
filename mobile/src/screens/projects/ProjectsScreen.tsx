import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  RefreshControl,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { EmptyState } from '../../components/EmptyState';
import { OfflineBanner } from '../../components/OfflineBanner';
import { ScreenContainer } from '../../components/ScreenContainer';
import { StatusBadge, toneForStageOrService } from '../../components/StatusBadge';
import { RootStackParamList } from '../../navigation/types';
import { cloverApi } from '../../services/api/cloverApi';
import { useStudioData } from '../../store/StudioDataContext';
import { PIPELINE_STAGES, ProposalItem } from '../../types';
import { colors, radius, spacing, touchTarget, typography } from '../../theme/tokens';

type Segment = 'pipeline' | 'proposals';

export const ProjectsScreen: React.FC = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { inquiries, proposals, customDomain, onboarding, isRefreshing, offlineError, refreshAll } =
    useStudioData();
  const [segment, setSegment] = useState<Segment>('pipeline');
  const [stageFilter, setStageFilter] = useState<string>('All');
  const currency = onboarding?.profile.currency || 'USD';

  const filteredProjects = useMemo(() => {
    if (stageFilter === 'All') return inquiries;
    return inquiries.filter((inq) => inq.Pipeline_Stage === stageFilter);
  }, [inquiries, stageFilter]);

  const handleCopyProposal = async (proposal: ProposalItem) => {
    const url = cloverApi.buildProposalShareUrl(proposal, customDomain);
    await Clipboard.setStringAsync(url);
    Alert.alert('Proposal link copied', url);
  };

  const handleShareProposal = async (proposal: ProposalItem) => {
    const url = cloverApi.buildProposalShareUrl(proposal, customDomain);
    await Share.share({
      title: proposal.Title,
      message: `${proposal.Title}\n${url}`,
      url,
    }).catch(() => {});
  };

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <Text style={typography.screenTitle}>Projects &amp; Proposals</Text>
        <View style={styles.segmentWrap}>
          <TouchableOpacity
            style={[styles.segmentBtn, segment === 'pipeline' && styles.segmentBtnActive]}
            onPress={() => setSegment('pipeline')}
          >
            <Text style={[styles.segmentText, segment === 'pipeline' && styles.segmentTextActive]}>
              Pipeline ({inquiries.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.segmentBtn, segment === 'proposals' && styles.segmentBtnActive]}
            onPress={() => setSegment('proposals')}
          >
            <Text style={[styles.segmentText, segment === 'proposals' && styles.segmentTextActive]}>
              Proposals ({proposals.length})
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <OfflineBanner message={offlineError} onRetry={() => void refreshAll(true)} />

      {segment === 'pipeline' ? (
        <>
          <FlatList
            horizontal
            data={['All', ...PIPELINE_STAGES]}
            keyExtractor={(s) => s}
            showsHorizontalScrollIndicator={false}
            style={styles.stageRow}
            contentContainerStyle={styles.stageRowContent}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[styles.stagePill, stageFilter === item && styles.stagePillActive]}
                onPress={() => setStageFilter(item)}
              >
                <Text style={[styles.stagePillText, stageFilter === item && styles.stagePillTextActive]}>
                  {item}
                </Text>
              </TouchableOpacity>
            )}
          />

          <FlatList
            data={filteredProjects}
            keyExtractor={(item) => String(item.Inquiry_ID)}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={isRefreshing}
                onRefresh={() => void refreshAll(true)}
                tintColor={colors.mint}
              />
            }
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.card}
                onPress={() => navigation.navigate('ProjectDetail', { inquiry: item })}
                activeOpacity={0.78}
              >
                <View style={styles.cardTop}>
                  <Text style={typography.cardTitle} numberOfLines={1}>
                    {item.Contact_Name}
                  </Text>
                  <StatusBadge
                    label={item.Pipeline_Stage}
                    tone={toneForStageOrService(item.Pipeline_Stage)}
                  />
                </View>

                <Text style={styles.cardSub}>
                  {item.Service_Type}
                  {item.Event_Date ? ` · ${item.Event_Date}` : ''}
                </Text>

                <View style={styles.cardFooter}>
                  <Text style={styles.valueText}>
                    {item.Estimated_Value
                      ? `${currency} ${Number(item.Estimated_Value).toLocaleString()}`
                      : 'Est. value TBD'}
                  </Text>
                  <Text style={styles.linkText}>Open Brief →</Text>
                </View>
              </TouchableOpacity>
            )}
            ListEmptyComponent={
              <EmptyState
                icon="briefcase-outline"
                title="No projects in this stage"
                subtitle="Move leads across stages or add a new inquiry using the + button."
              />
            }
          />
        </>
      ) : (
        <FlatList
          data={proposals}
          keyExtractor={(item) => String(item.Proposal_ID)}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={() => void refreshAll(true)}
              tintColor={colors.mint}
            />
          }
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={styles.cardTop}>
                <Text style={typography.cardTitle} numberOfLines={1}>
                  {item.Title}
                </Text>
                <StatusBadge label={item.Status || 'Draft'} tone={toneForStageOrService(item.Status)} />
              </View>
              <Text style={styles.cardSub}>
                {item.Contacts?.Name || 'Unassigned client'}
                {item.Packages?.Name ? ` · ${item.Packages.Name}` : ''}
                {item.Packages?.Price ? ` (${currency} ${item.Packages.Price})` : ''}
              </Text>
              <View style={styles.proposalActions}>
                <TouchableOpacity
                  style={styles.actionBtn}
                  onPress={() => void handleCopyProposal(item)}
                >
                  <Ionicons name="copy-outline" size={16} color={colors.ink} />
                  <Text style={styles.actionBtnText}>Copy Link</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionBtn, styles.actionBtnMint]}
                  onPress={() => void handleShareProposal(item)}
                >
                  <Ionicons name="share-outline" size={16} color={colors.mint} />
                  <Text style={[styles.actionBtnText, { color: colors.mint }]}>Share Proposal</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
          ListEmptyComponent={
            <EmptyState
              icon="document-text-outline"
              title="No proposals yet"
              subtitle="Proposals created in Clover appear here for instant mobile sharing."
            />
          }
        />
      )}
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    gap: spacing.md,
  },
  segmentWrap: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.pill,
    padding: 4,
    borderWidth: 1,
    borderColor: colors.border,
  },
  segmentBtn: {
    flex: 1,
    minHeight: 38,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentBtnActive: {
    backgroundColor: colors.surface,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.muted,
  },
  segmentTextActive: {
    color: colors.ink,
    fontWeight: '700',
  },
  stageRow: {
    maxHeight: 52,
    flexGrow: 0,
  },
  stageRowContent: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
    alignItems: 'center',
  },
  stagePill: {
    minHeight: 34,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    justifyContent: 'center',
  },
  stagePillActive: {
    backgroundColor: colors.ink,
    borderColor: colors.ink,
  },
  stagePillText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.muted,
  },
  stagePillTextActive: {
    color: colors.white,
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: 110,
    gap: spacing.md,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  cardSub: {
    fontSize: 13,
    color: colors.muted,
    marginTop: 6,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.surfaceMuted,
  },
  valueText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.ink,
  },
  linkText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.mint,
  },
  proposalActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  actionBtn: {
    flex: 1,
    minHeight: touchTarget.minHeight - 4,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.canvas,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  actionBtnMint: {
    backgroundColor: colors.mintSoft,
    borderColor: colors.mintBorder,
  },
  actionBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.ink,
  },
});
