import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { cloverApi } from '../services/api/cloverApi';
import { useStudioData } from '../store/StudioDataContext';
import { EXPENSE_CATEGORIES } from '../types';
import { colors, radius, spacing, touchTarget } from '../theme/tokens';

type SheetMode = 'menu' | 'new-lead' | 'log-expense' | 'share-link';

interface QuickActionSheetProps {
  visible: boolean;
  onClose: () => void;
}

export const QuickActionSheet: React.FC<QuickActionSheetProps> = ({ visible, onClose }) => {
  const { proposals, galleries, customDomain, createLeadAndRefresh, logExpenseAndRefresh } =
    useStudioData();
  const [mode, setMode] = useState<SheetMode>('menu');
  const [saving, setSaving] = useState(false);

  // New Lead fields
  const [leadName, setLeadName] = useState('');
  const [leadEmail, setLeadEmail] = useState('');
  const [leadPhone, setLeadPhone] = useState('');
  const [leadService, setLeadService] = useState('Weddings');
  const [leadDate, setLeadDate] = useState('');
  const [leadNotes, setLeadNotes] = useState('');

  // Expense fields
  const [expenseCategory, setExpenseCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseDesc, setExpenseDesc] = useState('');

  const resetAndClose = () => {
    setMode('menu');
    setLeadName('');
    setLeadEmail('');
    setLeadPhone('');
    setLeadDate('');
    setLeadNotes('');
    setExpenseAmount('');
    setExpenseDesc('');
    onClose();
  };

  const handleCreateLead = async () => {
    if (!leadName.trim()) {
      Alert.alert('Client name required', 'Please enter the client or couple name.');
      return;
    }
    setSaving(true);
    try {
      await createLeadAndRefresh({
        name: leadName.trim(),
        email: leadEmail.trim(),
        phone: leadPhone.trim(),
        serviceType: leadService.trim() || 'Photography',
        eventDate: leadDate.trim() || undefined,
        notes: leadNotes.trim() || undefined,
      });
      Alert.alert('Lead added', `${leadName.trim()} was added to your Clover pipeline.`);
      resetAndClose();
    } catch (err) {
      Alert.alert('Unable to save lead', err instanceof Error ? err.message : 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogExpense = async () => {
    const parsed = Number(expenseAmount);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      Alert.alert('Enter a valid amount', 'Please enter an expense amount greater than 0.');
      return;
    }
    setSaving(true);
    try {
      await logExpenseAndRefresh({
        category: expenseCategory,
        amount: parsed,
        date: new Date().toISOString().split('T')[0],
        description: expenseDesc.trim(),
      });
      Alert.alert('Expense logged', `${expenseCategory} expense saved.`);
      resetAndClose();
    } catch (err) {
      Alert.alert(
        'Unable to log expense',
        err instanceof Error ? err.message : 'Please try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleShareUrl = async (title: string, url: string) => {
    try {
      await Share.share({
        title,
        message: `${title}\n${url}`,
        url,
      });
    } catch {
      // user cancelled share sheet
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={resetAndClose}>
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <TouchableOpacity style={styles.dismissArea} activeOpacity={1} onPress={resetAndClose} />
        <View style={styles.sheet}>
          <View style={styles.handle} />

          <View style={styles.sheetHeader}>
            {mode !== 'menu' ? (
              <TouchableOpacity style={styles.backBtn} onPress={() => setMode('menu')}>
                <Ionicons name="arrow-back" size={20} color={colors.ink} />
              </TouchableOpacity>
            ) : null}
            <Text style={styles.sheetTitle}>
              {mode === 'menu'
                ? 'Quick Studio Action'
                : mode === 'new-lead'
                  ? 'New Lead / Inquiry'
                  : mode === 'log-expense'
                    ? 'Log Studio Expense'
                    : 'Share Proposal or Gallery'}
            </Text>
            <TouchableOpacity style={styles.backBtn} onPress={resetAndClose}>
              <Ionicons name="close" size={20} color={colors.muted} />
            </TouchableOpacity>
          </View>

          {mode === 'menu' ? (
            <View style={styles.menuList}>
              <TouchableOpacity
                style={styles.menuRow}
                onPress={() => setMode('new-lead')}
                activeOpacity={0.75}
              >
                <View style={styles.menuIcon}>
                  <Ionicons name="person-add-outline" size={20} color={colors.mint} />
                </View>
                <View style={styles.menuTextWrap}>
                  <Text style={styles.menuTitle}>New Lead / Inquiry</Text>
                  <Text style={styles.menuSub}>Capture a couple or shoot inquiry on the go</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.subtle} />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.menuRow}
                onPress={() => setMode('log-expense')}
                activeOpacity={0.75}
              >
                <View style={styles.menuIcon}>
                  <Ionicons name="receipt-outline" size={20} color={colors.mint} />
                </View>
                <View style={styles.menuTextWrap}>
                  <Text style={styles.menuTitle}>Log Studio Expense</Text>
                  <Text style={styles.menuSub}>Gear, travel, second shooters, or print costs</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.subtle} />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.menuRow}
                onPress={() => setMode('share-link')}
                activeOpacity={0.75}
              >
                <View style={styles.menuIcon}>
                  <Ionicons name="share-outline" size={20} color={colors.mint} />
                </View>
                <View style={styles.menuTextWrap}>
                  <Text style={styles.menuTitle}>Share Proposal or Gallery Link</Text>
                  <Text style={styles.menuSub}>Send client links via AirDrop, WhatsApp, or SMS</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.subtle} />
              </TouchableOpacity>
            </View>
          ) : null}

          {mode === 'new-lead' ? (
            <ScrollView style={styles.formScroll} keyboardShouldPersistTaps="handled">
              <Text style={styles.label}>Client / Couple Name *</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Maya & Jordan"
                placeholderTextColor={colors.subtle}
                value={leadName}
                onChangeText={setLeadName}
              />

              <Text style={styles.label}>Service Type</Text>
              <View style={styles.chipRow}>
                {['Weddings', 'Portraits', 'Engagement', 'Commercial'].map((svc) => (
                  <TouchableOpacity
                    key={svc}
                    style={[styles.chip, leadService === svc && styles.chipActive]}
                    onPress={() => setLeadService(svc)}
                  >
                    <Text style={[styles.chipText, leadService === svc && styles.chipTextActive]}>
                      {svc}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.label}>Email</Text>
              <TextInput
                style={styles.input}
                placeholder="client@email.com"
                placeholderTextColor={colors.subtle}
                keyboardType="email-address"
                autoCapitalize="none"
                value={leadEmail}
                onChangeText={setLeadEmail}
              />

              <Text style={styles.label}>Phone</Text>
              <TextInput
                style={styles.input}
                placeholder="+1 (876) 555-0192"
                placeholderTextColor={colors.subtle}
                keyboardType="phone-pad"
                value={leadPhone}
                onChangeText={setLeadPhone}
              />

              <Text style={styles.label}>Event Date (YYYY-MM-DD)</Text>
              <TextInput
                style={styles.input}
                placeholder="2026-12-20"
                placeholderTextColor={colors.subtle}
                value={leadDate}
                onChangeText={setLeadDate}
              />

              <Text style={styles.label}>Notes</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Venue, coverage hours, or key notes…"
                placeholderTextColor={colors.subtle}
                multiline
                value={leadNotes}
                onChangeText={setLeadNotes}
              />

              <TouchableOpacity
                style={[styles.primaryBtn, saving && styles.disabledBtn]}
                onPress={handleCreateLead}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator color={colors.white} />
                ) : (
                  <Text style={styles.primaryBtnText}>Create Lead</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          ) : null}

          {mode === 'log-expense' ? (
            <ScrollView style={styles.formScroll} keyboardShouldPersistTaps="handled">
              <Text style={styles.label}>Category</Text>
              <View style={styles.chipRow}>
                {EXPENSE_CATEGORIES.map((cat) => (
                  <TouchableOpacity
                    key={cat}
                    style={[styles.chip, expenseCategory === cat && styles.chipActive]}
                    onPress={() => setExpenseCategory(cat)}
                  >
                    <Text style={[styles.chipText, expenseCategory === cat && styles.chipTextActive]}>
                      {cat}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.label}>Amount *</Text>
              <TextInput
                style={styles.input}
                placeholder="125.00"
                placeholderTextColor={colors.subtle}
                keyboardType="decimal-pad"
                value={expenseAmount}
                onChangeText={setExpenseAmount}
              />

              <Text style={styles.label}>Description</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Second shooter deposit or memory cards"
                placeholderTextColor={colors.subtle}
                value={expenseDesc}
                onChangeText={setExpenseDesc}
              />

              <TouchableOpacity
                style={[styles.primaryBtn, saving && styles.disabledBtn]}
                onPress={handleLogExpense}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator color={colors.white} />
                ) : (
                  <Text style={styles.primaryBtnText}>Save Expense</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          ) : null}

          {mode === 'share-link' ? (
            <ScrollView style={styles.formScroll}>
              <Text style={styles.shareGroupTitle}>CLIENT GALLERIES</Text>
              {galleries.length === 0 ? (
                <Text style={styles.emptyShare}>No galleries yet.</Text>
              ) : (
                galleries.slice(0, 5).map((g) => (
                  <TouchableOpacity
                    key={g.Gallery_ID}
                    style={styles.shareRow}
                    onPress={() =>
                      handleShareUrl(g.Title, cloverApi.buildGalleryShareUrl(g, customDomain))
                    }
                  >
                    <View style={styles.menuTextWrap}>
                      <Text style={styles.menuTitle}>{g.Title}</Text>
                      <Text style={styles.menuSub}>{g.Client_Name || g.Slug}</Text>
                    </View>
                    <Ionicons name="share-social-outline" size={18} color={colors.mint} />
                  </TouchableOpacity>
                ))
              )}

              <Text style={[styles.shareGroupTitle, { marginTop: spacing.lg }]}>PROPOSALS</Text>
              {proposals.length === 0 ? (
                <Text style={styles.emptyShare}>No proposals yet.</Text>
              ) : (
                proposals.slice(0, 5).map((p) => (
                  <TouchableOpacity
                    key={p.Proposal_ID}
                    style={styles.shareRow}
                    onPress={() =>
                      handleShareUrl(p.Title, cloverApi.buildProposalShareUrl(p, customDomain))
                    }
                  >
                    <View style={styles.menuTextWrap}>
                      <Text style={styles.menuTitle}>{p.Title}</Text>
                      <Text style={styles.menuSub}>
                        {p.Contacts?.Name || 'Client'} · {p.Status}
                      </Text>
                    </View>
                    <Ionicons name="share-social-outline" size={18} color={colors.mint} />
                  </TouchableOpacity>
                ))
              )}
            </ScrollView>
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(28, 29, 34, 0.36)',
    justifyContent: 'flex-end',
  },
  dismissArea: {
    flex: 1,
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xxxl,
    paddingTop: spacing.sm,
    maxHeight: '85%',
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.borderStrong,
    alignSelf: 'center',
    marginBottom: spacing.md,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetTitle: {
    flex: 1,
    fontSize: 17,
    fontWeight: '700',
    color: colors.ink,
  },
  menuList: {
    gap: spacing.md,
  },
  menuRow: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.border,
  },
  menuIcon: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    backgroundColor: colors.mintSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTextWrap: {
    flex: 1,
  },
  menuTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.ink,
  },
  menuSub: {
    fontSize: 12.5,
    color: colors.muted,
    marginTop: 2,
  },
  formScroll: {
    maxHeight: 460,
  },
  label: {
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: colors.muted,
    marginBottom: 6,
    marginTop: spacing.md,
  },
  input: {
    minHeight: touchTarget.minHeight,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.canvas,
    paddingHorizontal: spacing.md,
    fontSize: 15,
    color: colors.ink,
  },
  textArea: {
    minHeight: 84,
    paddingTop: spacing.md,
    textAlignVertical: 'top',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.canvas,
    justifyContent: 'center',
  },
  chipActive: {
    backgroundColor: colors.mintSoft,
    borderColor: colors.mint,
  },
  chipText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.muted,
  },
  chipTextActive: {
    color: colors.mint,
  },
  primaryBtn: {
    marginTop: spacing.xl,
    minHeight: 50,
    borderRadius: radius.pill,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledBtn: {
    opacity: 0.6,
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.white,
  },
  shareGroupTitle: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: colors.subtle,
    marginBottom: spacing.sm,
  },
  shareRow: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.sm,
  },
  emptyShare: {
    fontSize: 13,
    color: colors.subtle,
    marginBottom: spacing.sm,
  },
});
