/**
 * Riferimento strutturato a un'azione di una lista (banco, progetto, lista...).
 * Corrisponde alla chiave di `checkedActions`: `${listId}|${level}|${actionId}`,
 * dove `actionId` è `tieredId:stepId` per i passi degli scaglioni.
 */
export type RaidActionSource = {
  listId: string;
  level: number;
  actionId: string;
};

export type RaidAction = {
  id: string;
  /** Etichetta mostrata (istantanea al momento dell'aggiunta per le azioni collegate). */
  text: string;
  completed: boolean;
  createdAt: number;
  /**
   * Presente solo per le azioni importate da una lista: lo stato di completamento non vive in
   * `completed` ma in `checkedActions` (unica fonte di verità, bidirezionale con la lista).
   */
  source?: RaidActionSource;
};

export type RaidItem = {
  id: string;
  itemId: string;
  targetQuantity: number;
  foundQuantity: number;
  fromStash?: boolean;
  stashBaseTarget?: number;
};

export type RaidPlanState = {
  isRaidRunning: boolean;
  actions: RaidAction[];
  items: RaidItem[];
  preferredViewMode?: 'grid' | 'list';
  ignoredStashSnapshot?: Record<string, number>;
  updatedAt: number;
};
