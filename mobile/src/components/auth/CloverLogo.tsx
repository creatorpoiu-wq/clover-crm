import React from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';
import { colors } from '../../theme/tokens';

export interface CloverLogoProps {
  /** 'light' renders pure white mark & text (for #35885B mint splash); 'brand' renders mint emblem & dark ink text (for #FAF9F6 editorial surfaces). */
  variant?: 'light' | 'brand';
  /** Controls mark and wordmark scale. */
  size?: 'sm' | 'md' | 'lg';
  /** Layout direction for emblem + wordmark. */
  layout?: 'horizontal' | 'stacked';
  /** Optional editorial subtitle displayed beneath the wordmark (stacked layout). */
  subtitle?: string;
  style?: ViewStyle;
}

const SIZE_METRICS = {
  sm: { box: 32, leaf: 9, gap: 2, wordmark: 20, subtitle: 12 },
  md: { box: 42, leaf: 12, gap: 2.5, wordmark: 26, subtitle: 13.5 },
  lg: { box: 72, leaf: 21, gap: 4, wordmark: 38, subtitle: 15 },
} as const;

/**
 * Pure geometric Clover emblem + typographic wordmark.
 * Zero external photos or raster assets — renders crisply at any DPI.
 */
export const CloverLogo: React.FC<CloverLogoProps> = ({
  variant = 'brand',
  size = 'md',
  layout = 'horizontal',
  subtitle,
  style,
}) => {
  const m = SIZE_METRICS[size];
  const isLight = variant === 'light';

  const emblemBg = isLight ? 'rgba(255, 255, 255, 0.14)' : colors.brandMint;
  const emblemBorder = isLight ? 'rgba(255, 255, 255, 0.3)' : colors.brandMint;
  const leafColor = colors.white;
  const wordmarkColor = isLight ? colors.white : colors.ink;
  const dotColor = isLight ? 'rgba(255, 255, 255, 0.72)' : colors.brandMint;
  const subtitleColor = isLight ? 'rgba(255, 255, 255, 0.84)' : colors.muted;

  const leafRadius = m.leaf / 2;
  const cornerTight = Math.max(2, Math.round(m.leaf * 0.16));

  return (
    <View
      style={[
        layout === 'stacked' ? styles.stacked : styles.horizontal,
        style,
      ]}
      accessibilityRole="header"
      accessibilityLabel={subtitle ? `Clover — ${subtitle}` : 'Clover'}
    >
      <View
        style={[
          styles.emblemBox,
          {
            width: m.box,
            height: m.box,
            borderRadius: Math.round(m.box * 0.28),
            backgroundColor: emblemBg,
            borderColor: emblemBorder,
          },
        ]}
      >
        <View style={[styles.cloverGrid, { gap: m.gap }]}>
          <View style={[styles.cloverRow, { gap: m.gap }]}>
            <View
              style={{
                width: m.leaf,
                height: m.leaf,
                backgroundColor: leafColor,
                borderTopLeftRadius: leafRadius,
                borderTopRightRadius: leafRadius,
                borderBottomLeftRadius: leafRadius,
                borderBottomRightRadius: cornerTight,
              }}
            />
            <View
              style={{
                width: m.leaf,
                height: m.leaf,
                backgroundColor: leafColor,
                borderTopLeftRadius: leafRadius,
                borderTopRightRadius: leafRadius,
                borderBottomRightRadius: leafRadius,
                borderBottomLeftRadius: cornerTight,
              }}
            />
          </View>
          <View style={[styles.cloverRow, { gap: m.gap }]}>
            <View
              style={{
                width: m.leaf,
                height: m.leaf,
                backgroundColor: leafColor,
                borderTopLeftRadius: leafRadius,
                borderBottomLeftRadius: leafRadius,
                borderBottomRightRadius: leafRadius,
                borderTopRightRadius: cornerTight,
              }}
            />
            <View
              style={{
                width: m.leaf,
                height: m.leaf,
                backgroundColor: leafColor,
                borderTopRightRadius: leafRadius,
                borderBottomLeftRadius: leafRadius,
                borderBottomRightRadius: leafRadius,
                borderTopLeftRadius: cornerTight,
              }}
            />
          </View>
        </View>
      </View>

      <View style={layout === 'stacked' ? styles.stackedText : undefined}>
        <Text
          style={[
            styles.wordmark,
            {
              fontSize: m.wordmark,
              color: wordmarkColor,
              letterSpacing: size === 'lg' ? -0.9 : -0.5,
            },
          ]}
        >
          Clover
          <Text style={{ color: dotColor }}>.</Text>
        </Text>

        {subtitle ? (
          <Text
            style={[
              styles.subtitle,
              {
                fontSize: m.subtitle,
                color: subtitleColor,
                textAlign: layout === 'stacked' ? 'center' : 'left',
              },
            ]}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  horizontal: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  stacked: {
    flexDirection: 'column',
    alignItems: 'center',
    gap: 18,
  },
  stackedText: {
    alignItems: 'center',
  },
  emblemBox: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  cloverGrid: {
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cloverRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  wordmark: {
    fontWeight: '700',
  },
  subtitle: {
    marginTop: 8,
    fontWeight: '400',
    letterSpacing: 0.2,
    lineHeight: 21,
  },
});
