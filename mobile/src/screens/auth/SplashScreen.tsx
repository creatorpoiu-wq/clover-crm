import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, Animated, StyleSheet, Text, View } from 'react-native';
import Constants from 'expo-constants';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CloverLogo } from '../../components/auth/CloverLogo';
import { colors, spacing } from '../../theme/tokens';

export interface SplashScreenProps {
  /** When true, smoothly fades the splash overlay out and calls onFadeComplete. */
  isReady: boolean;
  onFadeComplete?: () => void;
  subtitle?: string;
}

/**
 * Full-bleed Clover brand mint-green (#35885B) typographic splash screen.
 * Pure white emblem + wordmark, zero photos or illustrations, smooth cross-dissolve exit.
 */
export const SplashScreen: React.FC<SplashScreenProps> = ({
  isReady,
  onFadeComplete,
  subtitle = 'Studio CRM for Photographers',
}) => {
  const containerOpacity = useRef(new Animated.Value(1)).current;
  const contentTranslateY = useRef(new Animated.Value(6)).current;
  const contentOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(contentOpacity, {
        toValue: 1,
        duration: 280,
        useNativeDriver: true,
      }),
      Animated.timing(contentTranslateY, {
        toValue: 0,
        duration: 320,
        useNativeDriver: true,
      }),
    ]).start();
  }, [contentOpacity, contentTranslateY]);

  useEffect(() => {
    if (!isReady) return;
    const timer = setTimeout(() => {
      Animated.timing(containerOpacity, {
        toValue: 0,
        duration: 280,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) onFadeComplete?.();
      });
    }, 320);

    return () => clearTimeout(timer);
  }, [containerOpacity, isReady, onFadeComplete]);

  const appVersion = Constants.expoConfig?.version || '1.0.0';

  return (
    <Animated.View
      style={[styles.overlay, { opacity: containerOpacity }]}
      pointerEvents={isReady ? 'none' : 'auto'}
    >
      <StatusBar style="light" />
      <SafeAreaView style={styles.safe} edges={['top', 'bottom', 'left', 'right']}>
        <View style={styles.topSpacer} />

        <Animated.View
          style={[
            styles.centerBlock,
            {
              opacity: contentOpacity,
              transform: [{ translateY: contentTranslateY }],
            },
          ]}
        >
          <CloverLogo
            variant="light"
            size="lg"
            layout="stacked"
            subtitle={subtitle}
          />
        </Animated.View>

        <View style={styles.footer}>
          <ActivityIndicator size="small" color="rgba(255, 255, 255, 0.85)" />
          <Text style={styles.versionText}>Clover Studio · v{appVersion}</Text>
        </View>
      </SafeAreaView>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 999,
    backgroundColor: colors.splashBg,
  },
  safe: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xxl,
    paddingVertical: spacing.xl,
  },
  topSpacer: {
    height: 32,
  },
  centerBlock: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    alignItems: 'center',
    gap: spacing.md,
    paddingBottom: spacing.sm,
  },
  versionText: {
    fontSize: 12,
    fontWeight: '500',
    letterSpacing: 0.4,
    color: 'rgba(255, 255, 255, 0.72)',
  },
});
