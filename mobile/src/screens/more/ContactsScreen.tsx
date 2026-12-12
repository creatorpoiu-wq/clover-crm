import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Linking,
  RefreshControl,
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
import { colors, radius, spacing, touchTarget } from '../../theme/tokens';

type Props = NativeStackScreenProps<RootStackParamList, 'Contacts'>;

export const ContactsScreen: React.FC<Props> = ({ navigation }) => {
  const { contacts, isRefreshing, refreshAll } = useStudioData();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return contacts;
    return contacts.filter(
      (c) =>
        (c.Name || '').toLowerCase().includes(q) ||
        (c.Email || '').toLowerCase().includes(q) ||
        (c.Phone || '').toLowerCase().includes(q)
    );
  }, [contacts, query]);

  const openUrl = (url: string, fallback: string) => {
    Linking.openURL(url).catch(() => Alert.alert('Unavailable', fallback));
  };

  return (
    <ScreenContainer>
      <View style={styles.topBar}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={20} color={colors.ink} />
        </TouchableOpacity>
        <Text style={styles.topTitle}>Contacts ({contacts.length})</Text>
        <View style={styles.backBtn} />
      </View>

      <View style={styles.searchWrap}>
        <Ionicons name="search-outline" size={18} color={colors.subtle} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search name, email, or phone…"
          placeholderTextColor={colors.subtle}
          value={query}
          onChangeText={setQuery}
        />
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(c) => String(c.Contact_ID)}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => void refreshAll(true)}
            tintColor={colors.mint}
          />
        }
        renderItem={({ item }) => {
          const phone = (item.Phone || '').replace(/[^\d+]/g, '');
          return (
            <View style={styles.card}>
              <View style={styles.cardTop}>
                <Text style={styles.name}>{item.Name}</Text>
                <StatusBadge
                  label={item.Package_Name || item.Status || 'Lead'}
                  tone={item.Package_Name ? 'mint' : 'neutral'}
                />
              </View>
              <Text style={styles.meta}>
                {item.Email || 'No email'} · {item.Phone || 'No phone'}
              </Text>
              <View style={styles.actions}>
                {phone ? (
                  <>
                    <TouchableOpacity
                      style={styles.pillBtn}
                      onPress={() => openUrl(`tel:${phone}`, 'Calling unavailable.')}
                    >
                      <Ionicons name="call-outline" size={15} color={colors.mint} />
                      <Text style={styles.pillText}>Call</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.pillBtn}
                      onPress={() => openUrl(`sms:${phone}`, 'SMS unavailable.')}
                    >
                      <Ionicons name="chatbox-outline" size={15} color={colors.mint} />
                      <Text style={styles.pillText}>SMS</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.pillBtn}
                      onPress={() =>
                        openUrl(`https://wa.me/${phone.replace(/\D/g, '')}`, 'WhatsApp unavailable.')
                      }
                    >
                      <Ionicons name="logo-whatsapp" size={15} color={colors.mint} />
                      <Text style={styles.pillText}>WhatsApp</Text>
                    </TouchableOpacity>
                  </>
                ) : null}
                {item.Email ? (
                  <TouchableOpacity
                    style={styles.pillBtn}
                    onPress={() => openUrl(`mailto:${item.Email}`, 'Email unavailable.')}
                  >
                    <Ionicons name="mail-outline" size={15} color={colors.mint} />
                    <Text style={styles.pillText}>Email</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>
          );
        }}
        ListEmptyComponent={
          <EmptyState
            icon="people-outline"
            title="No contacts yet"
            subtitle="Clients and leads appear here automatically."
          />
        }
      />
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
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    margin: spacing.lg,
    paddingHorizontal: spacing.md,
    minHeight: touchTarget.minHeight,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchInput: {
    flex: 1,
    fontSize: 14.5,
    color: colors.ink,
  },
  list: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxxl,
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
  name: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.ink,
    flex: 1,
  },
  meta: {
    fontSize: 12.5,
    color: colors.muted,
    marginTop: 4,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  pillBtn: {
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.mintSoft,
    borderWidth: 1,
    borderColor: colors.mintBorder,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  pillText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.mint,
  },
});
