import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  CalendarEventItem,
  ContactItem,
  DashboardFinanceSnapshot,
  ExpenseItem,
  GalleryItem,
  InquiryItem,
  OnboardingPayload,
  ProposalItem,
  StudioNotification,
} from '../../types';

const CACHE_PREFIX = '@clover_mobile_cache_v1:';

export interface CachedStudioSnapshot {
  onboarding: OnboardingPayload | null;
  inquiries: InquiryItem[];
  calendarEvents: CalendarEventItem[];
  notifications: StudioNotification[];
  contacts: ContactItem[];
  proposals: ProposalItem[];
  galleries: GalleryItem[];
  customDomain: string | null;
  expenses: ExpenseItem[];
  financeSnapshot: DashboardFinanceSnapshot;
  lastSyncedAt: string | null;
}

export const EMPTY_STUDIO_SNAPSHOT: CachedStudioSnapshot = {
  onboarding: null,
  inquiries: [],
  calendarEvents: [],
  notifications: [],
  contacts: [],
  proposals: [],
  galleries: [],
  customDomain: null,
  expenses: [],
  financeSnapshot: {
    totalRevenue: 0,
    pendingRevenue: 0,
    totalExpenses: 0,
    netMargin: 0,
  },
  lastSyncedAt: null,
};

function cacheKeyForUser(userId: string): string {
  return `${CACHE_PREFIX}studio:${userId}`;
}

export async function loadCachedStudioSnapshot(
  userId: string
): Promise<CachedStudioSnapshot | null> {
  try {
    const raw = await AsyncStorage.getItem(cacheKeyForUser(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedStudioSnapshot>;
    return {
      ...EMPTY_STUDIO_SNAPSHOT,
      ...parsed,
    };
  } catch {
    return null;
  }
}

export async function saveCachedStudioSnapshot(
  userId: string,
  snapshot: CachedStudioSnapshot
): Promise<void> {
  try {
    await AsyncStorage.setItem(cacheKeyForUser(userId), JSON.stringify(snapshot));
  } catch {
    // Non-fatal cache write failure
  }
}

export async function clearCachedStudioSnapshot(userId: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(cacheKeyForUser(userId));
  } catch {
    // ignore
  }
}
