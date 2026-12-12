import React, { useState } from 'react';
import {
  Alert,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { ScreenContainer } from '../../components/ScreenContainer';
import { StatusBadge, toneForStageOrService } from '../../components/StatusBadge';
import { RootStackParamList } from '../../navigation/types';
import { formatMessagePreview } from '../../services/api/cloverApi';
import { useStudioData } from '../../store/StudioDataContext';
import { PIPELINE_STAGES } from '../../types';
import { colors, radius, spacing, touchTarget, typography } from '../../theme/tokens';

type Props = NativeStackScreenProps<RootStackParamList, 'ProjectDetail'>;

export const ProjectDetailScreen: React.FC<Props> = ({ navigation, route }) => {
  const { inquiry } = route.params;
  const { onboarding, updateStageOptimistic } = useStudioData();
  const [stage, setStage] = useState(inquiry.Pipeline_Stage);
  const currency = onboarding?.profile.currency || 'USD';

  const handleSelectStage = async (next: string) => {
    setStage(next);
    try {
      await updateStageOptimistic(inquiry.Inquiry_ID, next);
    } catch (err) {
      Alert.alert('Update failed', err instanceof Error ? err.message : 'Try again.');
    }
  };

  const copyPin = async () => {
    if (!inquiry.Portal_Pin) return;
    await Clipboard.setStringAsync(inquiry.Portal_Pin);
    Alert.alert('Portal PIN copied', `PIN ${inquiry.Portal_Pin} copied to clipboard.`);
  };

  return (
    <ScreenContainer>
      <View style={styles.topBar}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={20} color={colors.ink} />
        </TouchableOpacity>
        <Text style={styles.topTitle} numberOfLines={1}>
          Project Brief
        </Text>
        <TouchableOpacity
          style={styles.replyHeaderBtn}
          onPress={() => navigation.navigate('ThreadDetail', { inquiry })}
        >
          <Ionicons name="chatbubble-outline" size={16} color={colors.mint} />
          <Text style={styles.replyHeaderText}>Messages</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.heroCard}>
          <View style={styles.heroRow}>
            <Text style={typography.screenTitle}>{inquiry.Contact_Name}</Text>
            <StatusBadge label={stage} tone={toneForStageOrService(stage)} />
          </View>
          <Text style={styles.heroSub}>
            {inquiry.Service_Type}
            {inquiry.Event_Date ? ` · ${inquiry.Event_Date}` : ''}
          </Text>

          <View style={styles.metaGrid}>
            <View style={styles.metaBox}>
              <Text style={typography.microLabel}>ESTIMATED VALUE</Text>
              <Text style={styles.metaValue}>
                {inquiry.Estimated_Value
                  ? `${currency} ${Number(inquiry.Estimated_Value).toLocaleString()}`
                  : '—'}
              </Text>
            </View>
            <View style={styles.metaBox}>
              <Text style={typography.microLabel}>LEAD SOURCE</Text>
              <Text style={styles.metaValue}>{inquiry.Lead_Source || 'Direct'}</Text>
            </View>
          </View>

          {inquiry.Portal_Pin ? (
            <TouchableOpacity style={styles.pinRow} onPress={copyPin}>
              <Ionicons name="lock-closed-outline" size={16} color={colors.mint} />
              <Text style={styles.pinText}>Client Portal PIN: {inquiry.Portal_Pin}</Text>
              <Text style={styles.copyTag}>Copy</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        <Text style={[typography.microLabel, styles.sectionLabel]}>PIPELINE STAGE</Text>
        <View style={styles.stageWrap}>
          {PIPELINE_STAGES.map((s) => (
            <TouchableOpacity
              key={s}
              style={[styles.stageBtn, stage === s && styles.stageBtnActive]}
              onPress={() => void handleSelectStage(s)}
            >
              <Text style={[styles.stageBtnText, stage === s && styles.stageBtnTextActive]}>{s}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={[typography.microLabel, styles.sectionLabel]}>LATEST INQUIRY BRIEF</Text>
        <View style={styles.noteCard}>
          <Text style={typography.body}>{formatMessagePreview(inquiry.Message)}</Text>
        </View>

        <Text style={[typography.microLabel, styles.sectionLabel]}>CLIENT CONTACT</Text>
        <View style={styles.contactCard}>
          <Text style={styles.contactLine}>{inquiry.Email || 'No email on file'}</Text>
          <Text style={styles.contactLine}>{inquiry.Phone || 'No phone on file'}</Text>
          <View style={styles.contactButtons}>
            {inquiry.Phone ? (
              <TouchableOpacity
                style={styles.contactBtn}
                onPress={() => void Linking.openURL(`tel:${inquiry.Phone}`)}
              >
                <Ionicons name="call-outline" size={16} color={colors.mint} />
                <Text style={styles.contactBtnText}>Call</Text>
              </TouchableOpacity>
            ) : null}
            {inquiry.Email ? (
              <TouchableOpacity
                style={styles.contactBtn}
                onPress={() => void Linking.openURL(`mailto:${inquiry.Email}`)}
              >
                <Ionicons name="mail-outline" size={16} color={colors.mint} />
                <Text style={styles.contactBtnText}>Email</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>
      </ScrollView>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  backBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    color: colors.ink,
  },
  replyHeaderBtn: {
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.mintSoft,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  replyHeaderText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.mint,
  },
  scroll: {
    padding: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  heroCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  heroSub: {
    fontSize: 14,
    color: colors.muted,
    marginTop: 4,
  },
  metaGrid: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.lg,
  },
  metaBox: {
    flex: 1,
    backgroundColor: colors.canvas,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  metaValue: {
    fontSize: 14.5,
    fontWeight: '700',
    color: colors.ink,
    marginTop: 4,
  },
  pinRow: {
    marginTop: spacing.md,
    minHeight: touchTarget.minHeight,
    borderRadius: radius.md,
    backgroundColor: colors.mintSoft,
    borderWidth: 1,
    borderColor: colors.mintBorder,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  pinText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.mint,
  },
  copyTag: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.mintDark,
  },
  sectionLabel: {
    marginTop: spacing.xl,
    marginBottom: spacing.sm,
  },
  stageWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  stageBtn: {
    minHeight: 40,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    justifyContent: 'center',
  },
  stageBtnActive: {
    backgroundColor: colors.ink,
    borderColor: colors.ink,
  },
  stageBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.inkSecondary,
  },
  stageBtnTextActive: {
    color: colors.white,
  },
  noteCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  contactCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  contactLine: {
    fontSize: 14,
    color: colors.ink,
  },
  contactButtons: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  contactBtn: {
    flex: 1,
    minHeight: touchTarget.minHeight,
    borderRadius: radius.pill,
    backgroundColor: colors.mintSoft,
    borderWidth: 1,
    borderColor: colors.mintBorder,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  contactBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.mint,
  },
});
