import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { EmptyState } from '../../components/EmptyState';
import { ScreenContainer } from '../../components/ScreenContainer';
import { StatusBadge } from '../../components/StatusBadge';
import { RootStackParamList } from '../../navigation/types';
import { useStudioData } from '../../store/StudioDataContext';
import { EXPENSE_CATEGORIES } from '../../types';
import { colors, radius, spacing, touchTarget, typography } from '../../theme/tokens';

type Props = NativeStackScreenProps<RootStackParamList, 'Finance'>;

export const FinanceScreen: React.FC<Props> = ({ navigation }) => {
  const {
    onboarding,
    expenses,
    financeSnapshot,
    isRefreshing,
    refreshAll,
    logExpenseAndRefresh,
  } = useStudioData();
  const currency = onboarding?.profile.currency || 'USD';

  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    const val = Number(amount);
    if (!Number.isFinite(val) || val <= 0) {
      Alert.alert('Enter an amount', 'Please enter a valid expense amount.');
      return;
    }
    setSaving(true);
    try {
      await logExpenseAndRefresh({
        category,
        amount: val,
        date: new Date().toISOString().split('T')[0],
        description: description.trim(),
      });
      setAmount('');
      setDescription('');
      Alert.alert('Expense logged', 'Your studio finance snapshot has been updated.');
    } catch (err) {
      Alert.alert('Could not save expense', err instanceof Error ? err.message : 'Try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenContainer keyboardAvoiding>
      <View style={styles.topBar}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={20} color={colors.ink} />
        </TouchableOpacity>
        <Text style={styles.topTitle}>Finance &amp; Expenses</Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => void refreshAll(true)}
            tintColor={colors.mint}
          />
        }
      >
        <View style={styles.kpiGrid}>
          <View style={styles.kpiCard}>
            <Text style={typography.microLabel}>REVENUE</Text>
            <Text style={styles.kpiVal}>
              {currency} {financeSnapshot.totalRevenue.toLocaleString()}
            </Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={typography.microLabel}>EXPENSES</Text>
            <Text style={styles.kpiVal}>
              {currency} {financeSnapshot.totalExpenses.toLocaleString()}
            </Text>
          </View>
        </View>

        <View style={styles.marginCard}>
          <Text style={typography.microLabel}>NET MARGIN</Text>
          <Text style={[styles.kpiVal, { color: colors.mint }]}>
            {currency} {financeSnapshot.netMargin.toLocaleString()}
          </Text>
        </View>

        {/* Quick Expense Logger */}
        <View style={styles.formCard}>
          <Text style={typography.sectionTitle}>Log Quick Expense</Text>
          <View style={styles.chipWrap}>
            {EXPENSE_CATEGORIES.map((cat) => (
              <TouchableOpacity
                key={cat}
                style={[styles.chip, category === cat && styles.chipActive]}
                onPress={() => setCategory(cat)}
              >
                <Text style={[styles.chipText, category === cat && styles.chipTextActive]}>
                  {cat}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <TextInput
            style={styles.input}
            placeholder={`Amount (${currency})`}
            placeholderTextColor={colors.subtle}
            keyboardType="decimal-pad"
            value={amount}
            onChangeText={setAmount}
          />
          <TextInput
            style={styles.input}
            placeholder="Description (e.g. Travel, second shooter, prints)"
            placeholderTextColor={colors.subtle}
            value={description}
            onChangeText={setDescription}
          />
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={handleSave}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <Text style={styles.primaryBtnText}>Save Expense</Text>
            )}
          </TouchableOpacity>
        </View>

        <Text style={[typography.sectionTitle, { marginTop: spacing.xl, marginBottom: spacing.md }]}>
          Recent Expenses
        </Text>

        {expenses.length === 0 ? (
          <EmptyState
            icon="receipt-outline"
            title="No expenses logged yet"
            subtitle="Log travel, gear, or crew expenses above to track studio profitability."
          />
        ) : (
          <View style={styles.list}>
            {expenses.slice(0, 15).map((exp) => (
              <View key={exp.Expense_ID} style={styles.expenseRow}>
                <View style={{ flex: 1 }}>
                  <StatusBadge label={exp.Category} tone="neutral" />
                  <Text style={styles.expDesc} numberOfLines={1}>
                    {exp.Description || exp.Expense_Date}
                  </Text>
                </View>
                <Text style={styles.expAmount}>
                  {currency} {Number(exp.Amount).toLocaleString()}
                </Text>
              </View>
            ))}
          </View>
        )}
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
  kpiGrid: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  marginCard: {
    marginTop: spacing.md,
    backgroundColor: colors.mintSoft,
    borderWidth: 1,
    borderColor: colors.mintBorder,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  kpiVal: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.ink,
    marginTop: 4,
  },
  formCard: {
    marginTop: spacing.xl,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    minHeight: 34,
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
    fontSize: 12,
    fontWeight: '600',
    color: colors.muted,
  },
  chipTextActive: {
    color: colors.mint,
  },
  input: {
    minHeight: touchTarget.minHeight,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.canvas,
    paddingHorizontal: spacing.md,
    fontSize: 14.5,
    color: colors.ink,
  },
  primaryBtn: {
    minHeight: 48,
    borderRadius: radius.pill,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: colors.white,
  },
  list: {
    gap: spacing.sm,
  },
  expenseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  expDesc: {
    fontSize: 13.5,
    color: colors.ink,
    marginTop: 6,
  },
  expAmount: {
    fontSize: 14.5,
    fontWeight: '700',
    color: colors.ink,
  },
});
