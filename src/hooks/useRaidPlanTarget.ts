import { useCallback } from 'react';
import { useAppStore } from '@/store';
import { isSectionActive } from '@/lib/sections';
import {
  findRaidActionBySource,
  findRaidItemByItemId,
  getRaidPlanTargetStatus,
  type RaidPlanTarget,
} from '@/engine/raidPlan';

export type RaidPlanTargetControls = {
  /** La sezione Pianificazione Raid è attiva e c'è qualcosa da pianificare. */
  available: boolean;
  /** Tutto il target è già in pianificazione. */
  isPlanned: boolean;
  /** Quanti elementi del target non sono ancora in pianificazione. */
  toAddCount: number;
  add: () => void;
  remove: () => void;
};

/**
 * Collega un `RaidPlanTarget` allo store della Pianificazione Raid: stato «già in pianificazione»,
 * aggiunta senza duplicati e rimozione. Usato da `AddToRaidPlanButton`.
 */
export const useRaidPlanTarget = (target: RaidPlanTarget): RaidPlanTargetControls => {
  const isRaidActive = useAppStore(s => isSectionActive('raid', s));
  const raidPlan = useAppStore(s => s.raidPlan);
  const addRaidAction = useAppStore(s => s.addRaidAction);
  const ensureRaidItem = useAppStore(s => s.ensureRaidItem);
  const removeRaidAction = useAppStore(s => s.removeRaidAction);
  const removeRaidItem = useAppStore(s => s.removeRaidItem);

  const { total, planned } = getRaidPlanTargetStatus(target, raidPlan);

  const add = useCallback(() => {
    if (target.kind === 'action') {
      addRaidAction(target.text, target.source);
      return;
    }
    for (const { itemId, quantity } of target.items) {
      if (quantity > 0) ensureRaidItem(itemId, quantity);
    }
  }, [target, addRaidAction, ensureRaidItem]);

  const remove = useCallback(() => {
    if (target.kind === 'action') {
      const found = findRaidActionBySource(raidPlan.actions, target.source);
      if (found) removeRaidAction(found.id);
      return;
    }
    for (const { itemId } of target.items) {
      const found = findRaidItemByItemId(raidPlan.items, itemId);
      if (found) removeRaidItem(found.id);
    }
  }, [target, raidPlan, removeRaidAction, removeRaidItem]);

  return {
    available: isRaidActive && total > 0,
    isPlanned: total > 0 && planned === total,
    toAddCount: total - planned,
    add,
    remove,
  };
};
