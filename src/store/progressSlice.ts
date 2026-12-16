import type { StateCreator } from 'zustand';
import type { AppState } from '@/types';
import { bootProfileState } from '@/store/boot';
import {
  levelsAbove,
} from '@/store/gameData';
import { currentLevelOf, getBaseLevel, getCascadeLowering, isActionWindowOpen, levelActionKeys, maxReachableLevel, unmetRequirements } from '@/lib/lists';
import { isListExpired } from '@/lib/expiration';
import { pruneStaleLinkedRaidActions } from '@/engine/raidPlan';

export type ProgressSlice = Pick<AppState,
  'currentLevels' | 'targetLevels' | 'activeModules' | 'checkedActions' | 'filterHideCompleted' | 'listOrder' |
  'ownedBlueprints' | 'filterHideOwnedBlueprints' |
  'ownedDesigns' | 'filterHideOwnedDesigns' |
  'ownedStencils' | 'filterHideOwnedStencils' |
  'collectionsViewMode' |
  'setModuleCurrentLevel' | 'toggleTargetLevel' | 'toggleModuleActive' | 'setFilterHideCompleted' |
  'setListOrder' | 'toggleAction' | 'completeRequirement' | 'setLevelActionsBatch' | 'setTieredActionStep' | 'upgradeModule' | 'resetProgress' |
  'toggleBlueprintOwned' | 'setBlueprintOwned' | 'setFilterHideOwnedBlueprints' |
  'toggleDesignOwned' | 'setDesignOwned' | 'setFilterHideOwnedDesigns' |
  'toggleStencilOwned' | 'setStencilOwned' | 'setFilterHideOwnedStencils' |
  'setCollectionsViewMode'
>;

/**
 * `true` se l'azione di una lista nota è fuori finestra (livello diverso da corrente + 1): va rifiutata.
 * Le chiavi che non appartengono a una lista (sfida danni e recupero PS delle spedizioni) non hanno finestra.
 */
const isOutOfActionWindow = (s: AppState, listId: string, level: number): boolean => {
  const list = s.getAllLists().find(l => l.id === listId);
  return list !== undefined && !isActionWindowOpen(level, currentLevelOf(list, s.currentLevels));
};

export const createProgressSlice: StateCreator<AppState, [], [], ProgressSlice> = (set, get) => ({
  currentLevels: bootProfileState.currentLevels,
  targetLevels: bootProfileState.targetLevels,
  activeModules: bootProfileState.activeModules,
  checkedActions: bootProfileState.checkedActions,
  filterHideCompleted: bootProfileState.filterHideCompleted,
  listOrder: bootProfileState.listOrder,
  ownedBlueprints: bootProfileState.ownedBlueprints,
  filterHideOwnedBlueprints: bootProfileState.filterHideOwnedBlueprints,
  ownedDesigns: bootProfileState.ownedDesigns,
  filterHideOwnedDesigns: bootProfileState.filterHideOwnedDesigns,
  ownedStencils: bootProfileState.ownedStencils,
  filterHideOwnedStencils: bootProfileState.filterHideOwnedStencils,
  collectionsViewMode: bootProfileState.collectionsViewMode,

  setModuleCurrentLevel: (moduleId, requestedLevel, deductMaterials = false) => {
    const s = get();
    const allLists = s.getAllLists();
    const list = allLists.find(w => w.id === moduleId);
    const prevLevel = list ? currentLevelOf(list, s.currentLevels) : (s.currentLevels[moduleId] ?? 0);
    // Un livello con un requisito su un'altra lista (es. Research Station Lvl 2 → Outpost Lvl 2) non si raggiunge
    // finché non è soddisfatto: salendo si ferma al livello appena sotto (#87).
    const level = list && requestedLevel > prevLevel
      ? Math.min(requestedLevel, maxReachableLevel(list, s.currentLevels))
      : requestedLevel;
    if (level === prevLevel) return;
    const currentLevels = { ...s.currentLevels, [moduleId]: level };

    const inventory = { ...s.inventory };
    const checkedActions = { ...s.checkedActions };
    const targetLevels = { ...s.targetLevels };
    if (list && level > prevLevel) {
      list.levels
        .filter(l => l.level > prevLevel && l.level <= level)
        .forEach(l => {
          if (deductMaterials) l.requirementItemIds.forEach(req => {
            if (checkedActions[`${moduleId}|${l.level}|item_${req.itemId}`]) return;
            inventory[req.itemId] = Math.max(0, (inventory[req.itemId] ?? 0) - req.quantity);
          });
          // Salendo, le azioni e i passi delle azioni a livelli dei livelli superati risultano completati.
          (l.actions ?? []).forEach(a => { checkedActions[`${moduleId}|${l.level}|${a.id}`] = true; });
          (l.tieredActions ?? []).forEach(t => (t.steps ?? []).forEach(st => { checkedActions[`${moduleId}|${l.level}|${t.id}:${st.id}`] = true; }));
        });
      const next = level + 1;
      const cur = targetLevels[moduleId] ?? [];
      if (next <= list.maxLevel && !cur.includes(next)) targetLevels[moduleId] = [...cur, next].sort((a, b) => a - b);
    } else if (list && level < prevLevel) {
      list.levels
        .filter(l => l.level > level && l.level <= prevLevel)
        .forEach(l => {
          // Scendendo si azzera ogni progresso dei livelli lasciati: azioni, passi e consegne di oggetti.
          levelActionKeys(list, l.level).forEach(key => { delete checkedActions[key]; });
        });
      // Le liste che richiedono i livelli appena lasciati scendono a loro volta, azzerando i loro progressi (#87).
      for (const step of getCascadeLowering(allLists, currentLevels, moduleId, level)) {
        currentLevels[step.listId] = step.to;
        const dependent = allLists.find(l => l.id === step.listId);
        if (!dependent) continue;
        dependent.levels
          .filter(l => l.level > step.to && l.level <= step.from)
          .forEach(l => levelActionKeys(dependent, l.level).forEach(key => { delete checkedActions[key]; }));
      }
    }

    // Le azioni di lista in pianificazione che dopo il cambio di livello non si possono più completare escono dal piano.
    const actions = pruneStaleLinkedRaidActions(s.raidPlan.actions, allLists, currentLevels);
    const raidPlan = actions === s.raidPlan.actions ? s.raidPlan : { ...s.raidPlan, actions, updatedAt: Date.now() };

    set({ currentLevels, inventory, checkedActions, targetLevels, raidPlan });
  },


  toggleTargetLevel: (moduleId, level) => {
    const s = get();
    const cur = s.targetLevels[moduleId] ?? [];
    const next = cur.includes(level)
      ? cur.filter(l => l !== level)
      : [...cur, level].sort((a, b) => a - b);
    set({ targetLevels: { ...s.targetLevels, [moduleId]: next } });
  },

  toggleModuleActive: (moduleId) => {
    const s = get();
    set({ activeModules: { ...s.activeModules, [moduleId]: !s.activeModules[moduleId] } });
  },

  setFilterHideCompleted: (val) => {
    set({ filterHideCompleted: val });
  },

  setListOrder: (order) => {
    set({ listOrder: order });
  },

  toggleAction: (listId, level, actionId) => {
    const s = get();
    if (isOutOfActionWindow(s, listId, level)) return;
    const key = `${listId}|${level}|${actionId}`;
    set({ checkedActions: { ...s.checkedActions, [key]: !s.checkedActions[key] } });
  },

  completeRequirement: (requirement) => {
    const s = get();
    const required = s.getAllLists().find(l => l.id === requirement.listId);
    // Solo per liste scadute (#186): non si possono più far salire dall'app, ma il giocatore le ha già completate in gioco.
    if (!required || !isListExpired(required)) return;
    // Avanza davvero la lista richiesta, senza detrarre materiali; resta com'è se è già oltre.
    const level = Math.max(currentLevelOf(required, s.currentLevels), requirement.level);
    s.setModuleCurrentLevel(required.id, level, false);
  },

  setLevelActionsBatch: (listId, level, actionIds, checked) => {
    const s = get();
    if (isOutOfActionWindow(s, listId, level)) return;
    const checkedActions = { ...s.checkedActions };
    for (const actionId of actionIds) {
      const key = `${listId}|${level}|${actionId}`;
      if (checked) {
        checkedActions[key] = true;
      } else {
        delete checkedActions[key];
      }
    }
    set({ checkedActions });
  },

  setTieredActionStep: (listId, level, tieredActionId, steps, stepIndex) => {
    const s = get();
    if (isOutOfActionWindow(s, listId, level)) return;
    const checkedActions = { ...s.checkedActions };
    const stepKey = (stepId: string) => `${listId}|${level}|${tieredActionId}:${stepId}`;

    const targetStep = steps[stepIndex];
    if (!targetStep) return;

    const isTargetChecked = Boolean(checkedActions[stepKey(targetStep.id)]);
    const isNextChecked = stepIndex + 1 < steps.length && Boolean(checkedActions[stepKey(steps[stepIndex + 1].id)]);

    if (!isTargetChecked) {
      // Check all steps up to stepIndex
      for (let i = 0; i <= stepIndex; i++) {
        checkedActions[stepKey(steps[i].id)] = true;
      }
    } else if (isNextChecked) {
      // Target is checked and subsequent steps are also checked -> keep up to stepIndex, uncheck after
      for (let i = stepIndex + 1; i < steps.length; i++) {
        delete checkedActions[stepKey(steps[i].id)];
      }
    } else {
      // Target is checked and next is NOT checked -> uncheck target step and any subsequent
      for (let i = stepIndex; i < steps.length; i++) {
        delete checkedActions[stepKey(steps[i].id)];
      }
    }

    set({ checkedActions });
  },

  upgradeModule: (moduleId) => {
    const s = get();
    const list = s.getAllLists().find(w => w.id === moduleId);
    if (!list) return;
    const currentLevel = currentLevelOf(list, s.currentLevels);
    if (currentLevel >= list.maxLevel) return;
    const nextLevel = list.levels.find(l => l.level === currentLevel + 1);
    if (!nextLevel) return;
    if (unmetRequirements(nextLevel, s.currentLevels).length > 0) return;
    const inventory = { ...s.inventory };
    nextLevel.requirementItemIds.forEach(req => {
      if (s.checkedActions[`${moduleId}|${nextLevel.level}|item_${req.itemId}`]) return;
      inventory[req.itemId] = Math.max(0, (inventory[req.itemId] ?? 0) - req.quantity);
    });
    const newLevel = currentLevel + 1;
    const currentLevels = { ...s.currentLevels, [moduleId]: newLevel };
    const checkedActions = { ...s.checkedActions };
    (nextLevel.actions ?? []).forEach(a => { checkedActions[`${moduleId}|${newLevel}|${a.id}`] = true; });
    (nextLevel.tieredActions ?? []).forEach(t => (t.steps ?? []).forEach(st => { checkedActions[`${moduleId}|${newLevel}|${t.id}:${st.id}`] = true; }));
    const targetLevels = { ...s.targetLevels };
    const next = newLevel + 1;
    const cur = targetLevels[moduleId] ?? [];
    if (next <= list.maxLevel && !cur.includes(next)) targetLevels[moduleId] = [...cur, next].sort((a, b) => a - b);
    set({ inventory, currentLevels, checkedActions, targetLevels });
  },

  resetProgress: () => {
    const s = get();
    const currentLevels = { ...s.currentLevels };
    const targetLevels = { ...s.targetLevels };
    const activeModules = { ...s.activeModules };
    const checkedActions = { ...s.checkedActions };

    // Liste conosciute (tutti i banchi, progetti, custom, e spedizioni)
    const allKnownLists = [...s.getAllLists(), ...s.expeditions];
    const seenIds = new Set<string>();

    allKnownLists.forEach(l => {
      if (seenIds.has(l.id)) return;
      seenIds.add(l.id);

      if (l.extractionWiped) {
        const baseLevel = getBaseLevel(l);
        currentLevels[l.id] = baseLevel;
        targetLevels[l.id] = levelsAbove(baseLevel, l.maxLevel);
        activeModules[l.id] = true;

        Object.keys(checkedActions).forEach(k => {
          if (k.startsWith(`${l.id}|`)) {
            delete checkedActions[k];
          }
        });
      }
    });

    // Rimuove anche le azioni temporanee di spedizione (damage challenge e catch-up)
    Object.keys(checkedActions).forEach(k => {
      if (k.startsWith('expedition-damage|') || k.startsWith('expedition-catchup|')) {
        delete checkedActions[k];
      }
    });

    set({
      currentLevels,
      targetLevels,
      activeModules,
      inventory: {},
      filterHideCompleted: true,
      listOrder: s.listOrder,
      customLists: s.customLists,
      checkedActions,
      ownedBlueprints: s.ownedBlueprints,
      filterHideOwnedBlueprints: false,
      ownedDesigns: s.ownedDesigns,
      filterHideOwnedDesigns: false,
      ownedStencils: s.ownedStencils,
      filterHideOwnedStencils: false,
      collectionsViewMode: s.collectionsViewMode,
    });
  },

  toggleBlueprintOwned: (id) => {
    const s = get();
    set({ ownedBlueprints: { ...s.ownedBlueprints, [id]: !s.ownedBlueprints[id] } });
  },

  setBlueprintOwned: (id, owned) => {
    const s = get();
    set({ ownedBlueprints: { ...s.ownedBlueprints, [id]: owned } });
  },

  setFilterHideOwnedBlueprints: (hide) => {
    set({ filterHideOwnedBlueprints: hide });
  },

  toggleDesignOwned: (id) => {
    const s = get();
    set({ ownedDesigns: { ...s.ownedDesigns, [id]: !s.ownedDesigns[id] } });
  },

  setDesignOwned: (id, owned) => {
    const s = get();
    set({ ownedDesigns: { ...s.ownedDesigns, [id]: owned } });
  },

  setFilterHideOwnedDesigns: (hide) => {
    set({ filterHideOwnedDesigns: hide });
  },

  toggleStencilOwned: (id) => {
    const s = get();
    set({ ownedStencils: { ...s.ownedStencils, [id]: !s.ownedStencils[id] } });
  },

  setStencilOwned: (id, owned) => {
    const s = get();
    set({ ownedStencils: { ...s.ownedStencils, [id]: owned } });
  },

  setFilterHideOwnedStencils: (hide) => {
    set({ filterHideOwnedStencils: hide });
  },

  setCollectionsViewMode: (mode) => {
    set({ collectionsViewMode: mode });
  },
});
