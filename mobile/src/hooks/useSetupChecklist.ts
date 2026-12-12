import { useMemo } from 'react';
import { useStudioData } from '../store/StudioDataContext';

/**
 * Computes live setup progress, remaining incomplete checklist items,
 * and snooze visibility for both the Home card and the persistent Settings checklist.
 */
export function useSetupChecklist() {
  const { onboarding, updateOnboardingState } = useStudioData();

  return useMemo(() => {
    const checklist = onboarding?.setupChecklist || null;
    const items = checklist?.items || [];
    const incompleteItems = items.filter((i) => !i.completed);
    const completedCount = checklist?.completedCount ?? 0;
    const totalCount = checklist?.totalCount ?? 4;
    const percent = checklist?.percent ?? 0;
    const isAllComplete = totalCount > 0 && completedCount >= totalCount;

    const snoozedUntilDate = checklist?.snoozedUntil ? new Date(checklist.snoozedUntil) : null;
    const isSnoozedOnHome = Boolean(
      snoozedUntilDate && !Number.isNaN(snoozedUntilDate.getTime()) && snoozedUntilDate > new Date()
    );

    const showHomeCard = Boolean(checklist && !isAllComplete && !isSnoozedOnHome);

    const snoozeForDays = async (days = 3) => {
      const until = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
      await updateOnboardingState({ snoozedUntil: until });
    };

    const unsnoozeOnHome = async () => {
      await updateOnboardingState({ snoozedUntil: null });
    };

    return {
      checklist,
      items,
      incompleteItems,
      completedCount,
      totalCount,
      percent,
      isAllComplete,
      isSnoozedOnHome,
      showHomeCard,
      snoozeForDays,
      unsnoozeOnHome,
    };
  }, [onboarding?.setupChecklist, updateOnboardingState]);
}
