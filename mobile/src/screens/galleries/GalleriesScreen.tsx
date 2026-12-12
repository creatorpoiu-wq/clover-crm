import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Image,
  RefreshControl,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as WebBrowser from 'expo-web-browser';
import { Ionicons } from '@expo/vector-icons';
import { EmptyState } from '../../components/EmptyState';
import { OfflineBanner } from '../../components/OfflineBanner';
import { ScreenContainer } from '../../components/ScreenContainer';
import { StatusBadge } from '../../components/StatusBadge';
import { cloverApi } from '../../services/api/cloverApi';
import { useStudioData } from '../../store/StudioDataContext';
import { GalleryItem } from '../../types';
import { colors, radius, spacing, touchTarget, typography } from '../../theme/tokens';

type GalleryFilter = 'all' | 'published' | 'draft';

export const GalleriesScreen: React.FC = () => {
  const { galleries, customDomain, isRefreshing, offlineError, refreshAll } = useStudioData();
  const [filter, setFilter] = useState<GalleryFilter>('all');

  const filtered = useMemo(() => {
    if (filter === 'published') return galleries.filter((g) => g.Is_Published);
    if (filter === 'draft') return galleries.filter((g) => !g.Is_Published);
    return galleries;
  }, [filter, galleries]);

  const handleShare = async (gallery: GalleryItem) => {
    const url = cloverApi.buildGalleryShareUrl(gallery, customDomain);
    await Share.share({
      title: gallery.Title,
      message: `${gallery.Title} — Client Gallery\n${url}`,
      url,
    }).catch(() => {});
  };

  const handleCopy = async (gallery: GalleryItem) => {
    const url = cloverApi.buildGalleryShareUrl(gallery, customDomain);
    await Clipboard.setStringAsync(url);
    Alert.alert('Gallery link copied', url);
  };

  const handlePreview = async (gallery: GalleryItem) => {
    const url = cloverApi.buildGalleryShareUrl(gallery, customDomain);
    await WebBrowser.openBrowserAsync(url);
  };

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <Text style={typography.screenTitle}>Client Galleries</Text>
        <Text style={typography.caption}>{galleries.length} studio collections</Text>
      </View>

      <OfflineBanner message={offlineError} onRetry={() => void refreshAll(true)} />

      <View style={styles.filterRow}>
        {(
          [
            { id: 'all', label: `All (${galleries.length})` },
            {
              id: 'published',
              label: `Published (${galleries.filter((g) => g.Is_Published).length})`,
            },
            {
              id: 'draft',
              label: `Draft (${galleries.filter((g) => !g.Is_Published).length})`,
            },
          ] as { id: GalleryFilter; label: string }[]
        ).map((tab) => (
          <TouchableOpacity
            key={tab.id}
            style={[styles.filterPill, filter === tab.id && styles.filterPillActive]}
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
        keyExtractor={(item) => String(item.Gallery_ID)}
        contentContainerStyle={styles.list}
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
            {item.Cover_Image ? (
              <Image source={{ uri: item.Cover_Image }} style={styles.cover} resizeMode="cover" />
            ) : (
              <View style={styles.coverPlaceholder}>
                <Ionicons name="images-outline" size={28} color={colors.mint} />
              </View>
            )}

            <View style={styles.cardBody}>
              <View style={styles.titleRow}>
                <Text style={typography.cardTitle} numberOfLines={1}>
                  {item.Title}
                </Text>
                <StatusBadge
                  label={item.Is_Published ? 'Published' : 'Draft'}
                  tone={item.Is_Published ? 'mint' : 'neutral'}
                />
              </View>
              <Text style={styles.subText}>
                {item.Client_Name || 'No client assigned'}
                {item.Event_Date ? ` · ${item.Event_Date}` : ''}
              </Text>

              <View style={styles.actionsRow}>
                <TouchableOpacity
                  style={styles.actionBtn}
                  onPress={() => void handleCopy(item)}
                >
                  <Ionicons name="copy-outline" size={16} color={colors.ink} />
                  <Text style={styles.actionBtnText}>Copy</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.actionBtn}
                  onPress={() => void handlePreview(item)}
                >
                  <Ionicons name="open-outline" size={16} color={colors.ink} />
                  <Text style={styles.actionBtnText}>View</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.actionBtn, styles.shareBtn]}
                  onPress={() => void handleShare(item)}
                >
                  <Ionicons name="share-outline" size={16} color={colors.mint} />
                  <Text style={[styles.actionBtnText, { color: colors.mint }]}>Share</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}
        ListEmptyComponent={
          <EmptyState
            icon="images-outline"
            title="No galleries found"
            subtitle="Published and draft client collections sync directly from Clover."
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
    paddingBottom: spacing.xs,
  },
  filterRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  filterPill: {
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    justifyContent: 'center',
  },
  filterPillActive: {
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
  list: {
    paddingHorizontal: spacing.lg,
    paddingBottom: 110,
    gap: spacing.lg,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  cover: {
    width: '100%',
    height: 164,
    backgroundColor: colors.surfaceMuted,
  },
  coverPlaceholder: {
    width: '100%',
    height: 120,
    backgroundColor: colors.mintSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBody: {
    padding: spacing.lg,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  subText: {
    fontSize: 13,
    color: colors.muted,
    marginTop: 4,
  },
  actionsRow: {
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
    gap: 5,
  },
  shareBtn: {
    backgroundColor: colors.mintSoft,
    borderColor: colors.mintBorder,
  },
  actionBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.ink,
  },
});
