import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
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
} from '../types';
import { cloverApi } from '../services/api/cloverApi';
import { CloverApiError } from '../services/api/client';
import {
  CachedStudioSnapshot,
  EMPTY_STUDIO_SNAPSHOT,
  loadCachedStudioSnapshot,
  saveCachedStudioSnapshot,
} from '../services/storage/localCache';
import { useAuth } from './AuthContext';

interface StudioDataContextValue {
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
  isLoading: boolean;
  isRefreshing: boolean;
  offlineError: string | null;
  refreshAll: (isPullRefresh?: boolean) => Promise<void>;
  updateOnboardingState: (
    patch: Parameters<typeof cloverApi.updateOnboarding>[0]
  ) => Promise<OnboardingPayload>;
  updateStageOptimistic: (inquiryId: number, stage: string) => Promise<void>;
  createLeadAndRefresh: (
    input: Parameters<typeof cloverApi.createLeadInquiry>[0]
  ) => Promise<void>;
  logExpenseAndRefresh: (input: Parameters<typeof cloverApi.logExpense>[0]) => Promise<void>;
}

const StudioDataContext = createContext<StudioDataContextValue | null>(null);

export const StudioDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [snapshot, setSnapshot] = useState<CachedStudioSnapshot>(EMPTY_STUDIO_SNAPSHOT);
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [offlineError, setOfflineError] = useState<string | null>(null);

  const persistSnapshot = useCallback(
    (next: CachedStudioSnapshot) => {
      setSnapshot(next);
      if (user?.id) {
        void saveCachedStudioSnapshot(user.id, next);
      }
    },
    [user?.id]
  );

  const refreshAll = useCallback(
    async (isPullRefresh = false) => {
      if (!user?.id) return;
      if (isPullRefresh) setIsRefreshing(true);
      else setIsLoading(true);

      try {
        const [
          onboardingRes,
          inquiriesRes,
          calendarRes,
          notificationsRes,
          contactsRes,
          proposalsRes,
          galleriesRes,
          expensesRes,
        ] = await Promise.allSettled([
          cloverApi.fetchOnboarding(),
          cloverApi.fetchInquiries(),
          cloverApi.fetchCalendarEvents(),
          cloverApi.fetchNotifications(),
          cloverApi.fetchContacts(),
          cloverApi.fetchProposals(),
          cloverApi.fetchGalleries(),
          cloverApi.fetchExpenses(),
        ]);

        const allFailed = [
          onboardingRes,
          inquiriesRes,
          calendarRes,
          notificationsRes,
          contactsRes,
          proposalsRes,
          galleriesRes,
          expensesRes,
        ].every((r) => r.status === 'rejected');

        if (allFailed) {
          const firstErr = onboardingRes.status === 'rejected' ? onboardingRes.reason : null;
          setOfflineError(
            firstErr instanceof CloverApiError
              ? firstErr.message
              : 'Unable to reach Clover. Showing cached studio data.'
          );
          return;
        }

        const nextExpenses =
          expensesRes.status === 'fulfilled' ? expensesRes.value : snapshot.expenses;
        const financeSnapshot = await cloverApi.fetchFinanceSnapshot(nextExpenses);

        const nextSnapshot: CachedStudioSnapshot = {
          onboarding:
            onboardingRes.status === 'fulfilled' ? onboardingRes.value : snapshot.onboarding,
          inquiries:
            inquiriesRes.status === 'fulfilled' ? inquiriesRes.value : snapshot.inquiries,
          calendarEvents:
            calendarRes.status === 'fulfilled' ? calendarRes.value : snapshot.calendarEvents,
          notifications:
            notificationsRes.status === 'fulfilled'
              ? notificationsRes.value
              : snapshot.notifications,
          contacts: contactsRes.status === 'fulfilled' ? contactsRes.value : snapshot.contacts,
          proposals:
            proposalsRes.status === 'fulfilled' ? proposalsRes.value : snapshot.proposals,
          galleries:
            galleriesRes.status === 'fulfilled' ? galleriesRes.value.galleries : snapshot.galleries,
          customDomain:
            galleriesRes.status === 'fulfilled'
              ? galleriesRes.value.customDomain
              : snapshot.customDomain,
          expenses: nextExpenses,
          financeSnapshot,
          lastSyncedAt: new Date().toISOString(),
        };

        setOfflineError(null);
        persistSnapshot(nextSnapshot);
      } catch (err) {
        setOfflineError(
          err instanceof Error ? err.message : 'Network error. Showing cached studio data.'
        );
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [persistSnapshot, snapshot, user?.id]
  );

  // Instant cold-start render from AsyncStorage cache, then background refresh from Clover API
  useEffect(() => {
    if (!user?.id) {
      setSnapshot(EMPTY_STUDIO_SNAPSHOT);
      setOfflineError(null);
      return;
    }

    let cancelled = false;
    loadCachedStudioSnapshot(user.id).then((cached) => {
      if (!cancelled && cached) {
        setSnapshot(cached);
      }
      if (!cancelled) {
        void refreshAll(false);
      }
    });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const updateOnboardingState = useCallback(
    async (patch: Parameters<typeof cloverApi.updateOnboarding>[0]) => {
      const updated = await cloverApi.updateOnboarding(patch);
      persistSnapshot({
        ...snapshot,
        onboarding: updated,
      });
      return updated;
    },
    [persistSnapshot, snapshot]
  );

  const updateStageOptimistic = useCallback(
    async (inquiryId: number, stage: string) => {
      const nextInquiries = snapshot.inquiries.map((inq) =>
        inq.Inquiry_ID === inquiryId ? { ...inq, Pipeline_Stage: stage } : inq
      );
      persistSnapshot({ ...snapshot, inquiries: nextInquiries });
      await cloverApi.updateInquiryStage(inquiryId, stage);
    },
    [persistSnapshot, snapshot]
  );

  const createLeadAndRefresh = useCallback(
    async (input: Parameters<typeof cloverApi.createLeadInquiry>[0]) => {
      await cloverApi.createLeadInquiry(input);
      await refreshAll(false);
    },
    [refreshAll]
  );

  const logExpenseAndRefresh = useCallback(
    async (input: Parameters<typeof cloverApi.logExpense>[0]) => {
      await cloverApi.logExpense(input);
      await refreshAll(false);
    },
    [refreshAll]
  );

  return (
    <StudioDataContext.Provider
      value={{
        ...snapshot,
        isLoading,
        isRefreshing,
        offlineError,
        refreshAll,
        updateOnboardingState,
        updateStageOptimistic,
        createLeadAndRefresh,
        logExpenseAndRefresh,
      }}
    >
      {children}
    </StudioDataContext.Provider>
  );
};

export function useStudioData(): StudioDataContextValue {
  const ctx = useContext(StudioDataContext);
  if (!ctx) throw new Error('useStudioData must be used inside StudioDataProvider');
  return ctx;
}
