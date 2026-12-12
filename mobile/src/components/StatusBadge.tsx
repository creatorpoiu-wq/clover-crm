import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '../theme/tokens';

export type BadgeTone = 'mint' | 'amber' | 'violet' | 'neutral' | 'danger';

interface StatusBadgeProps {
  label: string;
  tone?: BadgeTone;
}

const TONE_MAP: Record<BadgeTone, { bg: string; fg: string; border: string }> = {
  mint: { bg: colors.mintSoft, fg: colors.mint, border: colors.mintBorder },
  amber: { bg: colors.amberSoft, fg: colors.amber, border: colors.amberBorder },
  violet: { bg: colors.violetSoft, fg: colors.violet, border: '#DDD6FE' },
  danger: { bg: colors.dangerSoft, fg: colors.danger, border: colors.dangerBorder },
  neutral: { bg: colors.surfaceMuted, fg: colors.inkSecondary, border: colors.border },
};

export function toneForStageOrService(value?: string | null): BadgeTone {
  const v = (value || '').toLowerCase();
  if (v.includes('booked') || v.includes('published') || v.includes('wedding') || v.includes('accepted')) {
    return 'mint';
  }
  if (v.includes('new') || v.includes('proposal') || v.includes('birthday') || v.includes('pending')) {
    return 'amber';
  }
  if (v.includes('engagement') || v.includes('couple') || v.includes('portrait') || v.includes('discovery')) {
    return 'violet';
  }
  if (v.includes('overdue') || v.includes('declined') || v.includes('lost')) {
    return 'danger';
  }
  return 'neutral';
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ label, tone = 'neutral' }) => {
  const palette = TONE_MAP[tone];
  return (
    <View style={[styles.badge, { backgroundColor: palette.bg, borderColor: palette.border }]}>
      <Text style={[styles.label, { color: palette.fg }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
});
