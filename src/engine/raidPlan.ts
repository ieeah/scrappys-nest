import type { List, RaidAction, RaidActionSource, RaidItem, RaidPlanState } from '@/types';
import { actionWindowLevel, currentLevelOf, levelActionKeys } from '@/engine/lists';

/** Chiave di un'azione di lista: la stessa usata in `checkedActions`. */
export function raidActionSourceKey(source: RaidActionSource): string {
  return `${source.listId}|${source.level}|${source.actionId}`;
}

/** Trova nel piano l'azione collegata alla stessa azione di lista (evita i duplicati). */
export function findRaidActionBySource(
  actions: RaidAction[],
  source: RaidActionSource,
): RaidAction | undefined {
  const key = raidActionSourceKey(source);
  return actions.find(a => a.source !== undefined && raidActionSourceKey(a.source) === key);
}

/** Trova nel piano l'oggetto con lo stesso `itemId` (un solo record per oggetto). */
export function findRaidItemByItemId(items: RaidItem[], itemId: string): RaidItem | undefined {
  return items.find(i => i.itemId === itemId);
}

/**
 * Stato di completamento di un'azione del piano: per quelle collegate a una lista vale lo stato
 * in `checkedActions` (unica fonte di verità), per le azioni spot il flag `completed`.
 */
export function isRaidActionCompleted(
  action: RaidAction,
  checkedActions: Record<string, boolean>,
): boolean {
  return action.source ? Boolean(checkedActions[raidActionSourceKey(action.source)]) : action.completed;
}

/**
 * Toglie dal piano le azioni collegate a una lista che non possono più essere completate:
 * lista eliminata (`removedListIds`), azione o livello che non esistono più, oppure livello oltre la
 * finestra d'azione (corrente + 1), per esempio dopo aver abbassato il livello della lista.
 * I livelli già superati restano: risultano completati e li toglie «Applica alla Stash».
 * Una lista non nota (es. condivisa non caricata) non viene mai potata. Se non cambia nulla
 * restituisce lo stesso array, così i chiamanti possono evitare di scrivere lo stato.
 */
export function pruneStaleLinkedRaidActions(
  actions: RaidAction[],
  lists: List[],
  currentLevels: Record<string, number>,
  removedListIds: string[] = [],
): RaidAction[] {
  const byId = new Map(lists.map(l => [l.id, l]));
  const kept = actions.filter(a => {
    if (!a.source) return true;
    const { listId, level, actionId } = a.source;
    if (removedListIds.includes(listId)) return false;
    const list = byId.get(listId);
    if (!list) return true;
    if (level > actionWindowLevel(currentLevelOf(list, currentLevels))) return false;
    return levelActionKeys(list, level).includes(raidActionSourceKey({ listId, level, actionId }));
  });
  return kept.length === actions.length ? actions : kept;
}

/** Cosa si vuole mettere in pianificazione: uno o più oggetti (con quantità) oppure un'azione di lista. */
export type RaidPlanTarget =
  | { kind: 'items'; items: { itemId: string; quantity: number }[] }
  | { kind: 'action'; text: string; source: RaidActionSource };

export type RaidPlanTargetStatus = {
  /** Elementi da pianificare (oggetti con quantità > 0, oppure 1 per l'azione). */
  total: number;
  /** Quanti di questi sono già nel piano. */
  planned: number;
};

/** Pure: quanti elementi del target ci sono già nel piano. `total === 0` => niente da pianificare. */
export function getRaidPlanTargetStatus(
  target: RaidPlanTarget,
  plan: Pick<RaidPlanState, 'items' | 'actions'>,
): RaidPlanTargetStatus {
  if (target.kind === 'action') {
    return { total: 1, planned: findRaidActionBySource(plan.actions, target.source) ? 1 : 0 };
  }
  const wanted = new Set(target.items.filter(i => i.quantity > 0).map(i => i.itemId));
  let planned = 0;
  for (const itemId of wanted) {
    if (findRaidItemByItemId(plan.items, itemId)) planned++;
  }
  return { total: wanted.size, planned };
}

export type ApplyRaidPlanToStashResult = {
  inventory: Record<string, number>;
  items: RaidItem[];
  actions: RaidAction[];
  addedItemsCount: number;
  remainingItemsCount: number;
};

/**
 * Pure transformation that applies found Raid items to the Stash inventory:
 * - Items not required by the Stash are left untouched in the raid plan.
 * - Required items add `foundQuantity` to `inventory`; if `foundQuantity >= targetQuantity`,
 *   the item is removed from the raid plan; if partially found, `targetQuantity` and
 *   `stashBaseTarget` are scaled down and `foundQuantity` is reset to 0.
 * - Completed raid actions are removed; incomplete actions are preserved. Actions linked to a list
 *   (`source`) are completed according to `checkedActions`.
 */
export function applyRaidPlanToStashPure(
  raidPlan: Pick<RaidPlanState, 'items' | 'actions'>,
  inventory: Record<string, number>,
  totalRequired: Record<string, number>,
  checkedActions: Record<string, boolean> = {},
): ApplyRaidPlanToStashResult {
  const updatedInventory = { ...inventory };
  let addedItemsCount = 0;
  const remainingItems: RaidItem[] = [];

  for (const item of raidPlan.items) {
    const isNeeded = (totalRequired[item.itemId] ?? 0) > 0;
    if (!isNeeded) {
      // Oggetto non richiesto dallo Stash: non viene versato né scalato
      remainingItems.push(item);
      continue;
    }

    if (item.foundQuantity > 0) {
      updatedInventory[item.itemId] = (updatedInventory[item.itemId] ?? 0) + item.foundQuantity;
      addedItemsCount += item.foundQuantity;
    }

    if (item.foundQuantity >= item.targetQuantity) {
      // Rimuovi item dal raid (raggiunto o superato)
      continue;
    } else if (item.foundQuantity > 0) {
      // Trovato parzialmente: scala targetQuantity, resetta foundQuantity a 0
      const nextTarget = Math.max(1, item.targetQuantity - item.foundQuantity);
      const nextBaseTarget = item.fromStash
        ? Math.max(0, (item.stashBaseTarget ?? item.targetQuantity) - item.foundQuantity)
        : 0;
      const stillLinkedToStash = Boolean(item.fromStash && nextBaseTarget > 0);

      remainingItems.push({
        ...item,
        targetQuantity: nextTarget,
        fromStash: stillLinkedToStash,
        stashBaseTarget: stillLinkedToStash ? nextBaseTarget : undefined,
        foundQuantity: 0,
      });
    } else {
      // Nessun progresso trovato: rimane invariato
      remainingItems.push(item);
    }
  }

  // Rimuove azioni completate (anche quelle spuntate nella lista di origine), mantiene quelle incompiute
  const remainingActions = raidPlan.actions.filter(a => !isRaidActionCompleted(a, checkedActions));

  return {
    inventory: updatedInventory,
    items: remainingItems,
    actions: remainingActions,
    addedItemsCount,
    remainingItemsCount: remainingItems.length,
  };
}

/**
 * Pure transformation that synchronizes `fromStash` raid items with the current
 * Stash requirements and inventory, preserving any `manualDelta` added by the user.
 */
export function syncRaidWithStashPure(
  items: RaidItem[],
  inventory: Record<string, number>,
  totalRequired: Record<string, number>,
): RaidItem[] {
  const syncedItems: RaidItem[] = [];

  for (const item of items) {
    if (!item.fromStash) {
      // Aggiunto ex novo nel Raid: non viene toccato dallo Stash
      syncedItems.push(item);
      continue;
    }

    const neededNow = Math.max(0, (totalRequired[item.itemId] ?? 0) - (inventory[item.itemId] ?? 0));
    const baseTarget = item.stashBaseTarget ?? item.targetQuantity;
    const manualDelta = item.targetQuantity - baseTarget;
    const newTarget = Math.max(0, neededNow + manualDelta);

    if (newTarget > 0) {
      syncedItems.push({
        ...item,
        targetQuantity: newTarget,
        foundQuantity: Math.min(item.foundQuantity, newTarget),
        fromStash: neededNow > 0,
        stashBaseTarget: neededNow > 0 ? neededNow : undefined,
      });
    }
  }

  return syncedItems;
}

export type StashDiffEntry = {
  itemId: string;
  baseTarget: number;
  neededNow: number;
  delta: number;
};

export type StashDiffSummary = {
  stashTrackedItems: RaidItem[];
  currentStashSnapshot: Record<string, number>;
  diffs: StashDiffEntry[];
  hasStashDiff: boolean;
  isDiffIgnored: boolean;
  showStashDiffBanner: boolean;
};

/**
 * Pure check whether any `fromStash` raid item has drifted from the current Stash need.
 */
export function hasStashDiffPure(
  items: RaidItem[],
  inventory: Record<string, number>,
  totalRequired: Record<string, number>,
): boolean {
  return items.some(item => {
    if (!item.fromStash) return false;
    const neededNow = Math.max(0, (totalRequired[item.itemId] ?? 0) - (inventory[item.itemId] ?? 0));
    const baseTarget = item.stashBaseTarget ?? item.targetQuantity;
    return neededNow !== baseTarget;
  });
}

/**
 * Computes the full Stash diff summary (tracked items, current snapshot, diffs, and banner visibility).
 */
export function computeStashDiffPure(
  items: RaidItem[],
  inventory: Record<string, number>,
  totalRequired: Record<string, number>,
  ignoredStashSnapshot?: Record<string, number>,
): StashDiffSummary {
  const stashTrackedItems = items.filter(i => i.fromStash);
  const currentStashSnapshot: Record<string, number> = {};
  const diffs: StashDiffEntry[] = [];

  for (const item of stashTrackedItems) {
    const owned = inventory[item.itemId] ?? 0;
    currentStashSnapshot[item.itemId] = owned;

    const neededNow = Math.max(0, (totalRequired[item.itemId] ?? 0) - owned);
    const baseTarget = item.stashBaseTarget ?? item.targetQuantity;
    if (neededNow !== baseTarget) {
      diffs.push({
        itemId: item.itemId,
        baseTarget,
        neededNow,
        delta: neededNow - baseTarget,
      });
    }
  }

  const hasStashDiff = diffs.length > 0;
  const isDiffIgnored = Boolean(ignoredStashSnapshot) &&
    stashTrackedItems.every(item => (inventory[item.itemId] ?? 0) === ignoredStashSnapshot![item.itemId]);

  return {
    stashTrackedItems,
    currentStashSnapshot,
    diffs,
    hasStashDiff,
    isDiffIgnored,
    showStashDiffBanner: hasStashDiff && !isDiffIgnored,
  };
}
