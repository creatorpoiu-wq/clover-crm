import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Linking,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { ScreenContainer } from '../../components/ScreenContainer';
import { StatusBadge, toneForStageOrService } from '../../components/StatusBadge';
import { RootStackParamList } from '../../navigation/types';
import {
  cloverApi,
  formatOutboundSender,
  isOutboundSender,
  parseFullThreadMessage,
} from '../../services/api/cloverApi';
import { useStudioData } from '../../store/StudioDataContext';
import { CommunicationItem, PIPELINE_STAGES } from '../../types';
import { colors, radius, spacing, touchTarget } from '../../theme/tokens';

type Props = NativeStackScreenProps<RootStackParamList, 'ThreadDetail'>;

export const ThreadDetailScreen: React.FC<Props> = ({ navigation, route }) => {
  const { inquiry } = route.params;
  const { onboarding, updateStageOptimistic, refreshAll } = useStudioData();
  const companyName = onboarding?.profile.companyName || '';
  const [messages, setMessages] = useState<CommunicationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);
  const [stage, setStage] = useState(inquiry.Pipeline_Stage);

  const loadMessages = useCallback(async () => {
    setLoading(true);
    try {
      const list = await cloverApi.fetchCommunications(inquiry.Inquiry_ID);
      setMessages(list.reverse());
    } catch {
      // Keep existing list on flaky network
    } finally {
      setLoading(false);
    }
  }, [inquiry.Inquiry_ID]);

  useEffect(() => {
    void loadMessages();
  }, [loadMessages]);

  const handleStageChange = async (nextStage: string) => {
    setStage(nextStage);
    try {
      await updateStageOptimistic(inquiry.Inquiry_ID, nextStage);
    } catch (err) {
      Alert.alert('Unable to update stage', err instanceof Error ? err.message : 'Please try again.');
    }
  };

  const handleSend = async () => {
    const trimmed = replyText.trim();
    if (!trimmed) return;
    setSending(true);
    try {
      await cloverApi.sendReply({
        inquiryId: inquiry.Inquiry_ID,
        contactId: inquiry.Contact_ID,
        toEmail: inquiry.Email || undefined,
        subject: `Re: ${inquiry.Service_Type || 'Your Inquiry'}`,
        message: trimmed,
        studioName: companyName || 'Me',
        sendEmail: Boolean(inquiry.Email),
      });
      setReplyText('');
      await loadMessages();
      void refreshAll(false);
    } catch (err) {
      Alert.alert('Could not send reply', err instanceof Error ? err.message : 'Please try again.');
    } finally {
      setSending(false);
    }
  };

  const openContactLink = (url: string, fallback: string) => {
    Linking.openURL(url).catch(() => Alert.alert('Unavailable', fallback));
  };

  const phoneDigits = (inquiry.Phone || '').replace(/[^\d+]/g, '');

  return (
    <ScreenContainer keyboardAvoiding edges={['top', 'left', 'right', 'bottom']}>
      {/* Header */}
      <View style={styles.topBar}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={20} color={colors.ink} />
        </TouchableOpacity>
        <View style={styles.headerBody}>
          <Text style={styles.headerName} numberOfLines={1}>
            {inquiry.Contact_Name || 'Client Conversation'}
          </Text>
          <Text style={styles.headerSub} numberOfLines={1}>
            {inquiry.Service_Type}
            {inquiry.Event_Date ? ` · ${inquiry.Event_Date}` : ''}
          </Text>
        </View>
        <StatusBadge label={stage} tone={toneForStageOrService(stage)} />
      </View>

      {/* 1-Tap Outreach Actions (Call, Email, SMS, WhatsApp) */}
      <View style={styles.actionStrip}>
        {phoneDigits ? (
          <TouchableOpacity
            style={styles.quickPill}
            onPress={() => openContactLink(`tel:${phoneDigits}`, 'Phone calling unavailable.')}
          >
            <Ionicons name="call-outline" size={16} color={colors.mint} />
            <Text style={styles.quickPillText}>Call</Text>
          </TouchableOpacity>
        ) : null}
        {phoneDigits ? (
          <TouchableOpacity
            style={styles.quickPill}
            onPress={() => openContactLink(`sms:${phoneDigits}`, 'SMS unavailable.')}
          >
            <Ionicons name="chatbox-outline" size={16} color={colors.mint} />
            <Text style={styles.quickPillText}>SMS</Text>
          </TouchableOpacity>
        ) : null}
        {phoneDigits ? (
          <TouchableOpacity
            style={styles.quickPill}
            onPress={() =>
              openContactLink(
                `https://wa.me/${phoneDigits.replace(/\D/g, '')}`,
                'WhatsApp not installed.'
              )
            }
          >
            <Ionicons name="logo-whatsapp" size={16} color={colors.mint} />
            <Text style={styles.quickPillText}>WhatsApp</Text>
          </TouchableOpacity>
        ) : null}
        {inquiry.Email ? (
          <TouchableOpacity
            style={styles.quickPill}
            onPress={() =>
              openContactLink(`mailto:${inquiry.Email}`, 'No email app configured.')
            }
          >
            <Ionicons name="mail-outline" size={16} color={colors.mint} />
            <Text style={styles.quickPillText}>Email</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Quick Stage Switcher */}
      <FlatList
        horizontal
        data={PIPELINE_STAGES}
        keyExtractor={(s) => s}
        showsHorizontalScrollIndicator={false}
        style={styles.stageBar}
        contentContainerStyle={styles.stageBarContent}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.stageChip, stage === item && styles.stageChipActive]}
            onPress={() => void handleStageChange(item)}
          >
            <Text style={[styles.stageChipText, stage === item && styles.stageChipTextActive]}>
              {item}
            </Text>
          </TouchableOpacity>
        )}
      />

      {/* Conversation Thread */}
      {loading ? (
        <View style={styles.loaderWrap}>
          <ActivityIndicator color={colors.mint} />
        </View>
      ) : (
        <FlatList
          data={messages}
          keyExtractor={(m) => String(m.Comm_ID)}
          contentContainerStyle={styles.messagesList}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => {
            const isNote = (item.Last_Contact_By || '').toLowerCase().includes('note');
            const isStudio = !isNote && isOutboundSender(item.Last_Contact_By, companyName, item.Message);
            const parsed = parseFullThreadMessage(item.Message);
            const displaySender = isNote
              ? 'Internal Note'
              : isStudio
                ? formatOutboundSender(item.Last_Contact_By, companyName)
                : inquiry.Contact_Name || item.Last_Contact_By || 'Client';
            const timeLabel = item.Last_Contact_Date
              ? new Date(item.Last_Contact_Date).toLocaleString([], {
                  month: 'short',
                  day: 'numeric',
                  hour: 'numeric',
                  minute: '2-digit',
                })
              : '';

            return (
              <View
                style={[
                  styles.bubble,
                  isNote
                    ? styles.bubbleNote
                    : isStudio
                      ? styles.bubbleStudio
                      : styles.bubbleClient,
                ]}
              >
                <View style={styles.bubbleHeader}>
                  <View style={styles.bubbleHeaderLeft}>
                    {parsed.isEmail && !isNote ? (
                      <View
                        style={[
                          styles.channelPill,
                          isStudio ? styles.channelPillDark : styles.channelPillLight,
                        ]}
                      >
                        <Text
                          style={[
                            styles.channelPillText,
                            isStudio ? styles.channelPillTextDark : styles.channelPillTextLight,
                          ]}
                        >
                          {parsed.channelLabel}
                        </Text>
                      </View>
                    ) : null}
                    <Text
                      style={[
                        styles.bubbleSender,
                        isStudio && styles.bubbleTextStudio,
                      ]}
                      numberOfLines={1}
                    >
                      {displaySender}
                    </Text>
                  </View>
                  {timeLabel ? (
                    <Text
                      style={[
                        styles.bubbleTime,
                        isStudio && styles.bubbleTimeStudio,
                      ]}
                    >
                      {timeLabel}
                    </Text>
                  ) : null}
                </View>

                {parsed.subject ? (
                  <View
                    style={[
                      styles.subjectBox,
                      isStudio ? styles.subjectBoxDark : styles.subjectBoxLight,
                    ]}
                  >
                    <Text
                      style={[
                        styles.subjectText,
                        isStudio && styles.bubbleTextStudio,
                      ]}
                    >
                      {parsed.subject}
                    </Text>
                  </View>
                ) : null}

                <Text style={[styles.bubbleBody, isStudio && styles.bubbleTextStudio]}>
                  {parsed.body}
                </Text>
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={styles.emptyThread}>
              <Text style={styles.emptyThreadText}>
                Start the conversation below — replies sync with Clover Inbox.
              </Text>
            </View>
          }
        />
      )}

      {/* One-Handed Bottom Composer */}
      <View style={styles.composer}>
        <TextInput
          style={styles.composerInput}
          placeholder="Write a quick reply…"
          placeholderTextColor={colors.subtle}
          multiline
          value={replyText}
          onChangeText={setReplyText}
        />
        <TouchableOpacity
          style={[styles.sendBtn, (!replyText.trim() || sending) && styles.sendBtnDisabled]}
          onPress={handleSend}
          disabled={!replyText.trim() || sending}
        >
          {sending ? (
            <ActivityIndicator size="small" color={colors.white} />
          ) : (
            <Ionicons name="send" size={18} color={colors.white} />
          )}
        </TouchableOpacity>
      </View>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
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
  headerBody: {
    flex: 1,
  },
  headerName: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.ink,
  },
  headerSub: {
    fontSize: 12,
    color: colors.muted,
    marginTop: 1,
  },
  actionStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  quickPill: {
    minHeight: 38,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.mintSoft,
    borderWidth: 1,
    borderColor: colors.mintBorder,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  quickPillText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.mint,
  },
  stageBar: {
    maxHeight: 50,
    flexGrow: 0,
  },
  stageBarContent: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
    alignItems: 'center',
  },
  stageChip: {
    minHeight: 32,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
  },
  stageChipActive: {
    backgroundColor: colors.ink,
    borderColor: colors.ink,
  },
  stageChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.muted,
  },
  stageChipTextActive: {
    color: colors.white,
  },
  loaderWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  messagesList: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  bubble: {
    maxWidth: '90%',
    borderRadius: radius.lg,
    padding: spacing.md + 2,
  },
  bubbleClient: {
    alignSelf: 'flex-start',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  bubbleStudio: {
    alignSelf: 'flex-end',
    backgroundColor: colors.ink,
  },
  bubbleNote: {
    alignSelf: 'flex-end',
    backgroundColor: colors.amberSoft,
    borderWidth: 1,
    borderColor: colors.amberBorder,
  },
  bubbleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginBottom: 6,
  },
  bubbleHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  channelPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  channelPillDark: {
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  channelPillLight: {
    backgroundColor: colors.mintSoft,
  },
  channelPillText: {
    fontSize: 10,
    fontWeight: '700',
  },
  channelPillTextDark: {
    color: colors.white,
  },
  channelPillTextLight: {
    color: colors.mint,
  },
  bubbleSender: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.inkSecondary,
    flexShrink: 1,
  },
  bubbleTime: {
    fontSize: 10.5,
    color: colors.subtle,
  },
  bubbleTimeStudio: {
    color: 'rgba(255,255,255,0.65)',
  },
  subjectBox: {
    paddingBottom: 6,
    marginBottom: 8,
    borderBottomWidth: 1,
  },
  subjectBoxDark: {
    borderBottomColor: 'rgba(255,255,255,0.16)',
  },
  subjectBoxLight: {
    borderBottomColor: colors.border,
  },
  subjectText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.ink,
  },
  bubbleBody: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.ink,
  },
  bubbleTextStudio: {
    color: colors.white,
  },
  emptyThread: {
    paddingVertical: spacing.xxxl,
    alignItems: 'center',
  },
  emptyThreadText: {
    fontSize: 13.5,
    color: colors.subtle,
    textAlign: 'center',
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  composerInput: {
    flex: 1,
    minHeight: touchTarget.minHeight,
    maxHeight: 110,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.canvas,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    fontSize: 14.5,
    color: colors.ink,
  },
  sendBtn: {
    width: touchTarget.minWidth,
    height: touchTarget.minHeight,
    borderRadius: 23,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    opacity: 0.4,
  },
});
