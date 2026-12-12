import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ChecklistDeepLink, SetupChecklistItem } from '../types';
import { colors, radius, spacing, touchTarget } from '../theme/tokens';

interface SetupChecklistCardProps {
  completedCount: number;
  totalCount: number;
  percent: number;
  items: SetupChecklistItem[];
  onPressItem: (deepLink: ChecklistDeepLink) => void;
  onSnooze?: () => void;
  compact?: boolean;
}

export const SetupChecklistCard: React.FC<SetupChecklistCardProps> = ({
  completedCount,
  totalCount,
  percent,
  items,
  onPressItem,
  onSnooze,
  compact = true,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const visibleItems = compact ? items.filter((item) => !item.completed) : items;

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <TouchableOpacity
          style={styles.headerLeft}
          onPress={() => setCollapsed((c) => !c)}
          activeOpacity={0.75}
        >
          <View style={styles.eyebrowRow}>
            <Text style={styles.eyebrow}>FINISH YOUR SETUP</Text>
            <View style={styles.pill}>
              <Text style={styles.pillText}>
                {completedCount} of {totalCount} complete
              </Text>
            </View>
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${Math.max(6, percent)}%` }]} />
          </View>
        </TouchableOpacity>

        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={() => setCollapsed((c) => !c)}
            accessibilityLabel={collapsed ? 'Expand setup checklist' : 'Collapse setup checklist'}
          >
            <Ionicons
              name={collapsed ? 'chevron-down' : 'chevron-up'}
              size={18}
              color={colors.muted}
            />
          </TouchableOpacity>
          {onSnooze ? (
            <TouchableOpacity
              style={styles.iconBtn}
              onPress={onSnooze}
              accessibilityLabel="Snooze setup reminder on Home"
            >
              <Ionicons name="close" size={18} color={colors.muted} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {!collapsed ? (
        <View style={styles.list}>
          {visibleItems.map((item) => (
            <TouchableOpacity
              key={item.id}
              style={styles.itemRow}
              onPress={() => onPressItem(item.deepLink)}
              activeOpacity={0.72}
            >
              <View style={[styles.checkCircle, item.completed && styles.checkCircleDone]}>
                <Ionicons
                  name={item.completed ? 'checkmark' : 'ellipse-outline'}
                  size={14}
                  color={item.completed ? colors.white : colors.mint}
                />
              </View>
              <View style={styles.itemTextWrap}>
                <Text style={[styles.itemTitle, item.completed && styles.itemTitleDone]}>
                  {item.title}
                </Text>
                <Text style={styles.itemSub} numberOfLines={1}>
                  {item.skipped ? 'Skipped earlier · Tap to resume' : item.subtitle}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={colors.subtle} />
            </TouchableOpacity>
          ))}
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.mintBorder,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  headerLeft: {
    flex: 1,
  },
  eyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
    flexWrap: 'wrap',
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: colors.mint,
  },
  pill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.mintSoft,
  },
  pillText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.mint,
  },
  progressTrack: {
    height: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: radius.pill,
    backgroundColor: colors.mint,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
  },
  list: {
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  itemRow: {
    minHeight: touchTarget.minHeight + 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.border,
  },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.mintSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkCircleDone: {
    backgroundColor: colors.mint,
  },
  itemTextWrap: {
    flex: 1,
  },
  itemTitle: {
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.ink,
  },
  itemTitleDone: {
    color: colors.muted,
    textDecorationLine: 'line-through',
  },
  itemSub: {
    fontSize: 12,
    color: colors.muted,
    marginTop: 2,
  },
});
