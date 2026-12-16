import { useMemo, useState } from 'react';
import type { ItemInfo } from '@/types';
import { useAppStore } from '@/store';
import { getBaseItem } from '@/lib/baseItems';
import { pushHistory, popHistory } from '@/lib/itemDetailHistory';

export type ItemDetailNavigation = {
  activeItem: ItemInfo;
  /** Oggetto precedente della cronologia (null alla radice). */
  prevItem: ItemInfo | null;
  historyLength: number;
  navigateTo: (next: ItemInfo) => void;
  goBack: () => void;
};

/**
 * Cronologia di navigazione del dettaglio oggetto (varianti, blueprint, ingredienti). Un Base Item astratto
 * si apre sul suo Livello 1; al cambio di `initial.id` la cronologia riparte.
 */
export const useItemDetailNavigation = (initial: ItemInfo): ItemDetailNavigation => {
  const itemsInfo = useAppStore((s) => s.itemsInfo);

  // Se l'oggetto iniziale è un Base Item astratto, apri di default il suo Livello 1 (es. anvil -> anvil-i)
  const resolvedInitial = useMemo(() => {
    const bDef = getBaseItem(initial.id);
    if (bDef && bDef.variantItemIds?.length) {
      const tier1Id =
        bDef.variantItemIds.find((v) => v === bDef.id + '-i' || v.endsWith('-i')) ||
        bDef.variantItemIds[0];
      if (tier1Id && itemsInfo[tier1Id]) {
        return itemsInfo[tier1Id];
      }
    }
    return initial;
  }, [initial, itemsInfo]);

  const [history, setHistory] = useState<readonly ItemInfo[]>([resolvedInitial]);
  const [prevInitialId, setPrevInitialId] = useState<string>(initial.id);

  if (initial.id !== prevInitialId) {
    setPrevInitialId(initial.id);
    setHistory([resolvedInitial]);
  }

  return {
    activeItem: history[history.length - 1],
    prevItem: history.length > 1 ? history[history.length - 2] : null,
    historyLength: history.length,
    navigateTo: (next) => setHistory((prev) => pushHistory(prev, next)),
    goBack: () => setHistory((prev) => popHistory(prev)),
  };
};
