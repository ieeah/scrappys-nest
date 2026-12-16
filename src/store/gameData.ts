import type { ExpeditionList, ItemInfo, List, PassList, TieredAction } from '@/types';
import { getBaseLevel, isPass, pruneOutOfWindowChecks } from '@/lib/lists';
import { pruneStaleLinkedRaidActions } from '@/engine/raidPlan';
import { applyCustomItemsDraft } from '@/lib/customItems';
import workbenchesData from '@/data/workbenches.json';
import expeditionsData from '@/data/expeditions.json';
import projectsData from '@/data/projects.json';
import passesData from '@/data/passes.json';
import itemsData from '@/data/items.json';
import itemsOverridesData from '@/data/items-overrides.json';
import type { PersistedState } from '@/store/persistence';
import { applyIconFallbacks } from '@/lib/itemIcons';
import { stripReview } from '@/lib/overrideConflicts';
import { getBaseItemsMap, baseItemToItemInfo } from '@/lib/baseItems';
import { getDefaultEnabledSections } from '@/lib/sections';

// The Refiner bench gates item crafting (see refinerCraftLevel + the craftable-now badges).
export const REFINER_ID = 'refiner';

export const MAX_EXTRA_SKILL_POINTS = 15;

export const DEFAULT_EXPEDITION_DAMAGE: TieredAction = {
  id: 'damage-challenge',
  label: 'Damage Requirements',
  translations: { it: { label: 'Danni Richiesti' } },
  steps: [
    { id: 'tier-1', label: '5.000' },
    { id: 'tier-2', label: '10.000' },
    { id: 'tier-3', label: '30.000' },
    { id: 'tier-4', label: '50.000' },
    { id: 'tier-5', label: '100.000' },
  ],
};

export function computeEffectiveWorkbenches(): List[] {
  let list = (workbenchesData.items as List[]);
  if (import.meta.env.DEV) {
    try {
      const draft = localStorage.getItem('arc_benches_dev_lists_draft_v1');
      if (draft) {
        const parsed = JSON.parse(draft);
        if (parsed.workbench && Array.isArray(parsed.workbench)) {
          list = parsed.workbench;
        }
      }
    } catch { /* ignore */ }
  }
  return list.filter(w => w.maxLevel > 0);
}

export function computeEffectiveExpeditions(): ExpeditionList[] {
  const expRaw = expeditionsData as unknown as { lists?: ExpeditionList[]; items?: ExpeditionList[] };
  let list = expRaw.lists || expRaw.items || [];
  if (import.meta.env.DEV) {
    try {
      const draft = localStorage.getItem('arc_benches_dev_lists_draft_v1');
      if (draft) {
        const parsed = JSON.parse(draft);
        if (parsed.expedition && Array.isArray(parsed.expedition)) {
          list = parsed.expedition;
        }
      }
    } catch { /* ignore */ }
  }
  return list;
}

export function computeEffectiveProjects(): List[] {
  let list = ((projectsData as { lists?: List[] }).lists ?? []) as List[];
  if (import.meta.env.DEV) {
    try {
      const draft = localStorage.getItem('arc_benches_dev_lists_draft_v1');
      if (draft) {
        const parsed = JSON.parse(draft);
        if (parsed.project && Array.isArray(parsed.project)) {
          list = parsed.project;
        }
      }
    } catch { /* ignore */ }
  }
  return list.filter(p => p.maxLevel > 0);
}

/** Reward Pass del seed (`src/data/passes.json`); in dev le bozze di Gestione Liste li sostituiscono. */
export function computeEffectivePasses(): PassList[] {
  let list = ((passesData as unknown as { lists?: List[] }).lists ?? []) as List[];
  if (import.meta.env.DEV) {
    try {
      const draft = localStorage.getItem('arc_benches_dev_lists_draft_v1');
      if (draft) {
        const parsed = JSON.parse(draft);
        if (Array.isArray(parsed.pass)) list = parsed.pass;
      }
    } catch { /* ignore */ }
  }
  return list.filter(isPass).filter(p => p.maxLevel > 0);
}

export const workbenches = computeEffectiveWorkbenches();
export const expeditions = computeEffectiveExpeditions();
export const projects = computeEffectiveProjects();
export const passes = computeEffectivePasses();

export function computeEffectiveItemsInfo(): Record<string, ItemInfo> {
  const result: Record<string, ItemInfo> = { ...(itemsData as Record<string, ItemInfo>) };
  if (import.meta.env.DEV) applyCustomItemsDraft(result);
  let activeOverrides: Record<string, Partial<ItemInfo> & { hidden?: boolean }> =
    (itemsOverridesData as Record<string, Partial<ItemInfo> & { hidden?: boolean }>) || {};

  if (import.meta.env.DEV) {
    try {
      const draft = localStorage.getItem('dev_items_overrides_draft');
      if (draft) {
        activeOverrides = { ...activeOverrides, ...JSON.parse(draft) };
      }
    } catch { /* ignore */ }
  }

  for (const [id, ovr] of Object.entries(activeOverrides)) {
    if (!ovr) continue;
    if (ovr.hidden) {
      delete result[id];
      continue;
    }
    if (result[id]) {
      result[id] = {
        ...result[id],
        ...stripReview(ovr),
      };
    }
  }

  // Base Items (#143): integra i base items sintetici come ItemInfo nel catalogo
  const baseMap = getBaseItemsMap();
  for (const base of Object.values(baseMap)) {
    result[base.id] = baseItemToItemInfo(base);
  }

  // Icona: propria (custom/MetaForge) > ereditata (`iconFromItem`) > sottocategoria > categoria > generica
  applyIconFallbacks(result);

  return result;
}

export const itemsInfo = computeEffectiveItemsInfo();

export const levelsAbove = (current: number, max: number): number[] => {
  const r: number[] = [];
  for (let l = current + 1; l <= max; l++) r.push(l);
  return r;
};

export const migrateTargets = (
  savedTargets: Record<string, number | number[]> | undefined,
  savedLevels: Record<string, number> | undefined,
): Record<string, number[]> => {
  const out: Record<string, number[]> = {};
  if (!savedTargets) return out;
  for (const [id, val] of Object.entries(savedTargets)) {
    if (Array.isArray(val)) out[id] = val.filter((n): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0);
    else if (typeof val === 'number') out[id] = levelsAbove(savedLevels?.[id] ?? 0, val);
  }
  return out;
};

// Default progress state for the game workbenches (used on fresh profile + resetProgress).
export const defaultCurrentLevels: Record<string, number> = {};
export const defaultTargetLevels: Record<string, number[]> = {};
export const defaultActiveModules: Record<string, boolean> = {};
[...workbenches, ...expeditions, ...projects].forEach(list => {
  const cur = getBaseLevel(list);
  defaultCurrentLevels[list.id] = cur;
  defaultTargetLevels[list.id] = levelsAbove(cur, list.maxLevel);
  defaultActiveModules[list.id] = true;
});

/** Build the full in-memory state for a profile from its (partial) persisted slice. */
export const hydrateProfile = (loaded: Partial<PersistedState>): PersistedState => {
  const currentLevels = { ...defaultCurrentLevels, ...loaded.currentLevels };
  // Le spunte di azioni di livelli oltre la finestra (corrente + 1) non valgono e non si conservano.
  const knownLists = [...workbenches, ...projects, ...expeditions, ...(loaded.customLists ?? [])];
  const checkedActions = pruneOutOfWindowChecks(loaded.checkedActions ?? {}, knownLists, currentLevels);
  // Le azioni di lista in pianificazione che non si possono più completare (livello abbassato, azione sparita) si tolgono.
  const raidPlan = loaded.raidPlan
    ? { ...loaded.raidPlan, actions: pruneStaleLinkedRaidActions(loaded.raidPlan.actions, knownLists, currentLevels) }
    : { isRaidRunning: false, actions: [], items: [], updatedAt: Date.now() };
  return {
  currentLevels,
  targetLevels: {
    ...defaultTargetLevels,
    ...migrateTargets(loaded.targetLevels as Record<string, number | number[]> | undefined, loaded.currentLevels),
  },
  activeModules: { ...defaultActiveModules, ...loaded.activeModules },
  inventory: loaded.inventory ?? {},
  filterHideCompleted: loaded.filterHideCompleted ?? true,
  listOrder: loaded.listOrder ?? [...workbenches, ...projects].map(l => l.id),
  customLists: loaded.customLists ?? [],
  checkedActions,
  activePersonalityId: loaded.activePersonalityId ?? null,
  ownedBlueprints: loaded.ownedBlueprints ?? {},
  filterHideOwnedBlueprints: loaded.filterHideOwnedBlueprints ?? false,
  ownedDesigns: loaded.ownedDesigns ?? {},
  filterHideOwnedDesigns: loaded.filterHideOwnedDesigns ?? false,
  ownedStencils: loaded.ownedStencils ?? {},
  filterHideOwnedStencils: loaded.filterHideOwnedStencils ?? false,
  collectionsViewMode: loaded.collectionsViewMode ?? 'grid',
  // Left undefined when the profile never set one — callers resolve against the global setting.
  language: loaded.language,
  completedExpeditionsCount: loaded.completedExpeditionsCount ?? 0,
  earnedPermanentSkillPoints: loaded.earnedPermanentSkillPoints ?? 0,
  consecutiveStreak: loaded.consecutiveStreak ?? 0,
  departureWindowActive: loaded.departureWindowActive ?? false,
  activeRewardPass: loaded.activeRewardPass ?? null,
  completedRewardPasses: loaded.completedRewardPasses ?? [],
  raidPlan,
  enabledSections: {
    ...getDefaultEnabledSections(),
    ...(loaded.enabledSections ?? {}),
  },
  skillAllocations: loaded.skillAllocations ?? {},
  extraSkillPoints: (loaded as { extraSkillPoints?: number }).extraSkillPoints ?? 0,
  sandboxMode: loaded.sandboxMode ?? false,
  raiderLevel: loaded.raiderLevel ?? 75,
  useExpeditionBonus: loaded.useExpeditionBonus ?? true,
  };
};

/** Fresh (empty) progress for a brand-new profile. */
export const freshProfile = (): PersistedState => ({
  currentLevels: { ...defaultCurrentLevels },
  targetLevels: { ...defaultTargetLevels },
  activeModules: { ...defaultActiveModules },
  inventory: {},
  filterHideCompleted: true,
  listOrder: [...workbenches, ...projects].map(l => l.id),
  customLists: [],
  checkedActions: {},
  activePersonalityId: null,
  ownedBlueprints: {},
  filterHideOwnedBlueprints: false,
  ownedDesigns: {},
  filterHideOwnedDesigns: false,
  ownedStencils: {},
  filterHideOwnedStencils: false,
  collectionsViewMode: 'grid',
  language: undefined,
  completedExpeditionsCount: 0,
  earnedPermanentSkillPoints: 0,
  consecutiveStreak: 0,
  departureWindowActive: false,
  activeRewardPass: null,
  completedRewardPasses: [],
  raidPlan: { isRaidRunning: false, actions: [], items: [], updatedAt: Date.now() },
  enabledSections: getDefaultEnabledSections(),
  skillAllocations: {},
  extraSkillPoints: 0,
  sandboxMode: false,
  raiderLevel: 75,
  useExpeditionBonus: true,
});
