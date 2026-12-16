import { useState, useEffect, useMemo, useCallback } from 'react';
import { ChevronDown, LayoutGrid, List as ListIcon, ListChecks, ShoppingCart, Clock, Sparkles } from 'lucide-react';
import { useShallow } from 'zustand/shallow';
import { useAppStore } from '@/store';
import {
  getAllListsPure,
  getOrderedListsPure,
  getRefinerLevelPure,
  getTotalRequiredMaterialsPure,
  getMissingMaterialsPure,
  getStashActionsPure,
  getItemDependenciesPure,
  getItemPriorityMapPure,
  getActiveExpeditionPure,
} from '@/store/selectors';
import { REFINER_ID } from '@/store/gameData';
import { getCraftInfo } from '@/lib/craft';
import { getTraderPurchase, getTraderDisplayName, getTimeUntilDailyReset } from '@/lib/traders';
import { safeLS } from '@/lib/safeStorage';
import { v } from '@/lib/validate';
import { rarityOrder } from '@/lib/rarity';
import { cn } from '@/lib/cn';
import { SectionHeader } from '@/components/SectionHeader';
import { InventoryCard } from '@/components/InventoryCard';
import { InventoryListItem } from '@/components/InventoryListItem';
import { StashItemDetailSheet } from '@/components/StashItemDetailSheet';
import { AddToRaidPlanButton } from '@/components/AddToRaidPlanButton';
import { ActionSlider } from '@/components/ActionSlider';
import type { ItemInfo } from '@/types';

import { useListManager } from '@/hooks/useListManager';
import type { FilterCategory, SortOption } from '@/hooks/useListManager';
import { useRetainedItems } from '@/hooks/useRetainedItems';
import { ListControls } from '@/components/ListControls';
import { useTranslation, getItemName, getItemSearchFields, getActionLabel, getListName } from '@/i18n';
import { PageLayout } from '@/components/PageLayout';
import { isSectionActive } from '@/lib/sections';

const STASH_SORT_IDS = [
  'priority_asc', 'priority_desc',
  'name_asc', 'name_desc',
  'rarity_desc', 'rarity_asc',
  'type_asc', 'type_desc',
] as const;
const StashSortIdSchema = v.oneOf(STASH_SORT_IDS);
type StashSortId = typeof STASH_SORT_IDS[number];

type StashMaterial = {
  itemId: string;
  owned: number;
  required: number;
  missing: number;
  isCompleted: boolean;
};

export const StashPage = ({
  onOpenOverrides,
}: {
  onOpenOverrides?: (itemId: string) => void;
} = {}) => {
  const { t, language } = useTranslation();
  // Selettori mirati — re-render solo quando la slice pertinente cambia
  const inventory = useAppStore(s => s.inventory);
  const currentLevels = useAppStore(s => s.currentLevels);
  const targetLevels = useAppStore(s => s.targetLevels);
  const activeModules = useAppStore(s => s.activeModules);
  const checkedActions = useAppStore(s => s.checkedActions);
  const filterHideCompleted = useAppStore(s => s.filterHideCompleted);
  const itemsInfo = useAppStore(s => s.itemsInfo);
  const stashGridDensity = useAppStore(s => s.stashGridDensity);
  const stashPriorityMode = useAppStore(s => s.stashPriorityMode);
  const stashViewMode = useAppStore(s => s.stashViewMode);
  const setStashViewMode = useAppStore(s => s.setStashViewMode);

  const [selectedItemForDetail, setSelectedItemForDetail] = useState<ItemInfo | null>(null);
  const [showActions, setShowActions] = useState(true);
  const dailyReset = useMemo(() => getTimeUntilDailyReset(), []);

  const isProjectsActive = useAppStore(s => isSectionActive('projects', s));
  const isExpeditionsActive = useAppStore(s => isSectionActive('expeditions', s));
  const isRaidActive = useAppStore(s => isSectionActive('raid', s));
  const raidPlan = useAppStore(s => s.raidPlan);

  // Liste — cambiano raramente, mai su tap +/-
  const { workbenches, rawProjects, customLists, sharedCustomLists, listOrder, expeditions, completedExpeditionsCount } = useAppStore(
    useShallow(s => ({
      workbenches: s.workbenches,
      rawProjects: s.projects,
      customLists: s.customLists,
      sharedCustomLists: s.sharedCustomLists,
      listOrder: s.listOrder,
      expeditions: s.expeditions,
      completedExpeditionsCount: s.completedExpeditionsCount,
    })),
  );

  const projects = useMemo(() => isProjectsActive ? rawProjects : [], [isProjectsActive, rawProjects]);

  // Action refs — reference-stabili in Zustand, non causano re-render
  const incrementItem = useAppStore(s => s.incrementItem);
  const decrementItem = useAppStore(s => s.decrementItem);
  const setItemCount = useAppStore(s => s.setItemCount);
  const toggleAction = useAppStore(s => s.toggleAction);

  const activeExpedition = useMemo(
    () => isExpeditionsActive ? getActiveExpeditionPure(expeditions, completedExpeditionsCount) : undefined,
    [expeditions, completedExpeditionsCount, isExpeditionsActive],
  );

  const allLists = useMemo(
    () => getAllListsPure(workbenches, projects, sharedCustomLists, customLists, activeExpedition),
    [workbenches, projects, sharedCustomLists, customLists, activeExpedition],
  );

  const orderedLists = useMemo(
    () => getOrderedListsPure(allLists, listOrder),
    [allLists, listOrder],
  );

  const totalRequired = useMemo(
    () => getTotalRequiredMaterialsPure(
      allLists,
      activeModules,
      currentLevels,
      targetLevels,
      undefined,
      undefined,
      checkedActions,
    ),
    [allLists, activeModules, currentLevels, targetLevels, checkedActions],
  );

  const missingMaterials = useMemo(
    () => getMissingMaterialsPure(totalRequired, inventory),
    [totalRequired, inventory],
  );

  const allStashActions = useMemo(
    () => getStashActionsPure(orderedLists, activeModules, currentLevels, targetLevels, checkedActions),
    [orderedLists, activeModules, currentLevels, targetLevels, checkedActions],
  );

  const refinerLevel = useMemo(
    () => getRefinerLevelPure(currentLevels, REFINER_ID),
    [currentLevels],
  );

  const retainedEntries = useMemo(
    () => missingMaterials.map(m => ({ id: m.itemId, isCompleted: m.isCompleted })),
    [missingMaterials],
  );

  const {
    isRetained,
    isExiting,
    handleHoldStart,
    handleHoldEnd,
    markRetained,
    cancelRetained,
    clearAll: clearRetained,
  } = useRetainedItems(retainedEntries);

  const handleIncrementItem = useCallback((itemId: string, owned: number, required: number) => {
    if (owned + 1 >= required) {
      markRetained(itemId);
    }
    incrementItem(itemId);
  }, [markRetained, incrementItem]);

  const handleDecrementItem = useCallback((itemId: string, owned: number, required: number) => {
    if (owned <= required) {
      cancelRetained(itemId);
    }
    decrementItem(itemId);
  }, [cancelRetained, decrementItem]);

  const handleSetItemCount = useCallback((itemId: string, val: number, required: number, prevOwned: number) => {
    if (val >= required && prevOwned < required) {
      markRetained(itemId);
    } else if (val < required && prevOwned >= required) {
      cancelRetained(itemId);
    }
    setItemCount(itemId, val);
  }, [markRetained, cancelRetained, setItemCount]);

  // Mappa delle dipendenze per ciascun materiale
  const dependenciesMap = useMemo(() => {
    const map = new Map<string, ReturnType<typeof getItemDependenciesPure>>();
    for (const mat of missingMaterials) {
      map.set(
        mat.itemId,
        getItemDependenciesPure(mat.itemId, orderedLists, activeModules, currentLevels, targetLevels, undefined, checkedActions),
      );
    }
    return map;
  }, [missingMaterials, orderedLists, activeModules, currentLevels, targetLevels, checkedActions]);

  // Map pre-calcolata per priority sort: O(n) invece di O(n²) nel comparatore
  const priorityMap = useMemo(
    () => getItemPriorityMapPure(orderedLists, activeModules, currentLevels, targetLevels, stashPriorityMode, undefined, checkedActions),
    [orderedLists, activeModules, currentLevels, targetLevels, stashPriorityMode, checkedActions],
  );

  // Map pre-calcolata per gli oggetti inclusi nella pianificazione raid attiva
  const plannedMap = useMemo(() => {
    if (!isRaidActive) return new Map<string, number>();
    const map = new Map<string, number>();
    for (const item of raidPlan.items) {
      map.set(item.itemId, item.targetQuantity);
    }
    return map;
  }, [isRaidActive, raidPlan.items]);

  // Categorie di filtro statiche
  const filterCategories = useMemo<FilterCategory<StashMaterial>[]>(() => [
    {
      id: 'all',
      label: t('stash.filterAll'),
      predicate: item => (filterHideCompleted ? (!item.isCompleted || isRetained(item.itemId)) : true),
    },
    ...(isRaidActive ? [{
      id: 'planned',
      label: t('stash.filterPlanned'),
      predicate: (item: StashMaterial) => plannedMap.has(item.itemId) && (filterHideCompleted ? (!item.isCompleted || isRetained(item.itemId)) : true),
      countResolver: (materials: StashMaterial[]) => materials.filter(m => plannedMap.has(m.itemId) && (filterHideCompleted ? (!m.isCompleted || isRetained(m.itemId)) : true)).length,
    }] : []),
    {
      id: 'missing',
      label: t('stash.filterMissing'),
      predicate: item => !item.isCompleted || isRetained(item.itemId),
    },
    {
      id: 'craftable',
      label: t('stash.filterCraftable'),
      predicate: item => {
        const info = itemsInfo[item.itemId];
        const isCraftable = getCraftInfo(info, itemsInfo) !== null;
        return filterHideCompleted ? isCraftable && (!item.isCompleted || isRetained(item.itemId)) : isCraftable;
      },
    },
    {
      id: 'purchasable',
      label: t('stash.filterPurchasable'),
      predicate: item => {
        const isPurchasable = getTraderPurchase(item.itemId) !== null;
        return filterHideCompleted ? isPurchasable && (!item.isCompleted || isRetained(item.itemId)) : isPurchasable;
      },
    },
    {
      id: 'completed',
      label: t('stash.filterCompleted'),
      predicate: item => item.isCompleted,
      countResolver: materials => {
        const completedMaterials = materials.filter(m => m.isCompleted).length;
        const completedActions = allStashActions.filter(a => a.isCompleted).length;
        return completedMaterials + completedActions;
      },
    },
  ], [itemsInfo, filterHideCompleted, isRetained, allStashActions, plannedMap, isRaidActive, t]);

  // Opzioni di ordinamento statiche con label fissa e indicatore di direzione
  const sortOptions = useMemo<SortOption<StashMaterial>[]>(() => [
    {
      id: 'priority_asc',
      label: t('stash.sortPriority'),
      direction: 'asc',
      toggleId: 'priority_desc',
      compare: (a, b) => (priorityMap.get(a.itemId) ?? Number.MAX_SAFE_INTEGER) - (priorityMap.get(b.itemId) ?? Number.MAX_SAFE_INTEGER),
    },
    {
      id: 'priority_desc',
      label: t('stash.sortPriority'),
      direction: 'desc',
      toggleId: 'priority_asc',
      hideFromUi: true,
      compare: (a, b) => (priorityMap.get(b.itemId) ?? Number.MAX_SAFE_INTEGER) - (priorityMap.get(a.itemId) ?? Number.MAX_SAFE_INTEGER),
    },
    {
      id: 'name_asc',
      label: t('stash.sortName'),
      direction: 'asc',
      indicatorType: 'text',
      indicatorText: 'A-Z',
      toggleId: 'name_desc',
      compare: (a, b) => {
        const nameA = getItemName(itemsInfo[a.itemId], language) || a.itemId;
        const nameB = getItemName(itemsInfo[b.itemId], language) || b.itemId;
        return nameA.localeCompare(nameB, language, { sensitivity: 'base' });
      },
    },
    {
      id: 'name_desc',
      label: t('stash.sortName'),
      direction: 'desc',
      indicatorType: 'text',
      indicatorText: 'Z-A',
      toggleId: 'name_asc',
      hideFromUi: true,
      compare: (a, b) => {
        const nameA = getItemName(itemsInfo[a.itemId], language) || a.itemId;
        const nameB = getItemName(itemsInfo[b.itemId], language) || b.itemId;
        return nameB.localeCompare(nameA, language, { sensitivity: 'base' });
      },
    },
    {
      id: 'rarity_desc',
      label: t('stash.sortRarity'),
      direction: 'desc',
      toggleId: 'rarity_asc',
      compare: (a, b) => {
        const rA = rarityOrder[itemsInfo[a.itemId]?.rarity?.toLowerCase() ?? ''] ?? 0;
        const rB = rarityOrder[itemsInfo[b.itemId]?.rarity?.toLowerCase() ?? ''] ?? 0;
        return rB - rA;
      },
    },
    {
      id: 'rarity_asc',
      label: t('stash.sortRarity'),
      direction: 'asc',
      toggleId: 'rarity_desc',
      hideFromUi: true,
      compare: (a, b) => {
        const rA = rarityOrder[itemsInfo[a.itemId]?.rarity?.toLowerCase() ?? ''] ?? 0;
        const rB = rarityOrder[itemsInfo[b.itemId]?.rarity?.toLowerCase() ?? ''] ?? 0;
        return rA - rB;
      },
    },
    {
      id: 'type_asc',
      label: t('stash.sortType'),
      direction: 'asc',
      toggleId: 'type_desc',
      compare: (a, b) => {
        const tA = itemsInfo[a.itemId]?.item_type ?? '';
        const tB = itemsInfo[b.itemId]?.item_type ?? '';
        return tA.localeCompare(tB, language);
      },
    },
    {
      id: 'type_desc',
      label: t('stash.sortType'),
      direction: 'desc',
      toggleId: 'type_asc',
      hideFromUi: true,
      compare: (a, b) => {
        const tA = itemsInfo[a.itemId]?.item_type ?? '';
        const tB = itemsInfo[b.itemId]?.item_type ?? '';
        return tB.localeCompare(tA, language);
      },
    },
  ], [itemsInfo, priorityMap, language, t]);

  // Inizializza l'ordinamento salvato solo al mount
  const initialSortId = useMemo<StashSortId>(() => {
    return safeLS(() => {
      const raw = localStorage.getItem('stash-sort-v2');
      if (raw) return StashSortIdSchema.parse(JSON.parse(raw), 'priority_asc');
      return 'priority_asc';
    }, 'priority_asc');
  }, []);

  const {
    query,
    setQuery,
    activeCategoryId,
    setActiveCategoryId,
    activeSortId,
    setActiveSortId,
    processedItems,
    groupedItems,
    groupKeys,
  } = useListManager<StashMaterial>({
    items: missingMaterials,
    search: {
      fields: m => itemsInfo[m.itemId] ? getItemSearchFields(itemsInfo[m.itemId]) : [m.itemId],
    },
    filters: {
      categories: filterCategories,
      defaultCategoryId: 'all',
    },
    sorting: {
      options: sortOptions,
      defaultSortId: initialSortId,
    },
    grouping: {
      groupKey: item => {
        const purchase = getTraderPurchase(item.itemId);
        return purchase ? getTraderDisplayName(purchase.trader, language) : 'Altro';
      },
      defaultEnabled: true,
    },
  });

  // Cliccando su una categoria impostiamo activeCategoryId senza mutare il toggle globale
  const handleCategorySelect = (catId: string) => {
    clearRetained();
    setActiveCategoryId(catId);
  };

  const visibleActions = useMemo(() => {
    if (activeCategoryId === 'craftable' || activeCategoryId === 'purchasable') {
      return [];
    }
    if (activeCategoryId === 'missing') {
      return allStashActions.filter(a => !a.isCompleted);
    }
    if (activeCategoryId === 'completed') {
      return allStashActions.filter(a => a.isCompleted);
    }
    // activeCategoryId === 'all'
    if (filterHideCompleted) {
      return allStashActions.filter(a => !a.isCompleted);
    }
    return allStashActions;
  }, [allStashActions, activeCategoryId, filterHideCompleted]);

  // Persistenza ordinamento scelto dallo stash
  useEffect(() => {
    safeLS(() => localStorage.setItem('stash-sort-v2', JSON.stringify(activeSortId)), undefined);
  }, [activeSortId]);

  return (
    <PageLayout
      headerSlot={
        <>
          <div className="mb-3">
            <SectionHeader
              title="Stash"
              actions={
                <div className="flex items-center bg-gray-100 dark:bg-gray-800 p-0.5 rounded-xl border border-gray-200 dark:border-gray-700">
                  <button
                    onClick={() => setStashViewMode('grid')}
                    className={`p-1.5 rounded-lg transition-all ${
                      stashViewMode === 'grid'
                        ? 'bg-white dark:bg-gray-700 text-blue-600 dark:text-blue-400 shadow-xs'
                        : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-200'
                    }`}
                    title={t('stash.viewGrid')}
                    aria-label={t('stash.viewGrid')}
                  >
                    <LayoutGrid size={16} />
                  </button>
                  <button
                    onClick={() => setStashViewMode('list')}
                    className={`p-1.5 rounded-lg transition-all ${
                      stashViewMode === 'list'
                        ? 'bg-white dark:bg-gray-700 text-blue-600 dark:text-blue-400 shadow-xs'
                        : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-200'
                    }`}
                    title={t('stash.viewList')}
                    aria-label={t('stash.viewList')}
                  >
                    <ListIcon size={16} />
                  </button>
                </div>
              }
            />
          </div>
          <ListControls
            query={query}
            setQuery={setQuery}
            activeCategoryId={activeCategoryId}
            setActiveCategoryId={handleCategorySelect}
            activeSortId={activeSortId}
            setActiveSortId={setActiveSortId}
            groupByEnabled={false}
            setGroupByEnabled={() => {}}
            searchPlaceholder={t('stash.searchPlaceholder')}
            categories={filterCategories}
            sortOptions={sortOptions}
            sortType="pills" // Utilizza le pillole per l'ordinamento
            items={missingMaterials} // Calcola i badge sul totale reale dei materiali tracciati
          />
        </>
      }
    >
      {visibleActions.length > 0 && (
        <div className="mb-3 p-3 bg-amber-500/10 border border-amber-500/20 rounded-2xl space-y-2.5">
          <button
            onClick={() => setShowActions(prev => !prev)}
            className="w-full flex items-center justify-between text-left cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <ListChecks size={18} className="text-amber-500 shrink-0" />
              <span className="text-xs font-bold uppercase tracking-wider text-gray-800 dark:text-gray-200">
                {t('stash.actions')}
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500 text-white">
                {visibleActions.length}
              </span>
            </div>
            <ChevronDown
              size={16}
              className={cn('text-gray-400 transition-transform duration-200', showActions ? 'rotate-180' : '')}
            />
          </button>

          {showActions && (
            <div className="space-y-2 pt-1">
              {visibleActions.map(action => {
                const label = getActionLabel(action.action, language) || action.label;
                return (
                  <ActionSlider
                    key={`${action.listId}|${action.level}|${action.actionId}`}
                    label={label}
                    listName={getListName(action.list, language) || action.listName}
                    level={action.level}
                    maps={action.action?.maps}
                    carryItems={action.action?.carryItems}
                    isCompleted={action.isCompleted}
                    onComplete={() => toggleAction(action.listId, action.level, action.actionId)}
                    onToggle={() => toggleAction(action.listId, action.level, action.actionId)}
                    headerAction={
                      isRaidActive ? (
                        <AddToRaidPlanButton
                          variant="chip"
                          name={label}
                          target={{
                            kind: 'action',
                            text: label,
                            source: { listId: action.listId, level: action.level, actionId: action.actionId },
                          }}
                        />
                      ) : undefined
                    }
                  />
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeCategoryId === 'purchasable' && groupedItems ? (
        <div className="space-y-5">
          {/* Banner informativo commercianti & reset scorte */}
          <div className="p-3.5 bg-gradient-to-br from-sky-500/10 via-sky-500/5 to-transparent border border-sky-500/20 rounded-2xl space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShoppingCart size={16} className="text-sky-600 dark:text-sky-400 shrink-0" />
                <span className="text-xs font-bold text-gray-900 dark:text-gray-100">
                  {t('traders.bannerTitle')}
                </span>
              </div>
              <span
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-sky-100 dark:bg-sky-950/70 text-sky-700 dark:text-sky-300 border border-sky-300/60 dark:border-sky-800"
                title={t('traders.dailyResetAtUtc')}
              >
                <Clock size={11} className="text-sky-500 shrink-0" />
                <span>{t('traders.dailyResetCountdownShort', { time: dailyReset.formatted })}</span>
              </span>
            </div>
            <p className="text-[11px] text-gray-600 dark:text-gray-400 leading-relaxed">
              {t('traders.bannerSubtitle')}
            </p>
            <div className="flex items-start gap-1.5 pt-1.5 border-t border-sky-500/15 text-[11px] text-amber-700 dark:text-amber-300">
              <Sparkles size={13} className="text-amber-500 shrink-0 mt-0.5" />
              <span>
                <strong>{t('traders.nomadicEnvoyTitle')}:</strong> {t('traders.nomadicEnvoyNoticeShort')}.
              </span>
            </div>
          </div>
          {groupKeys.map(groupName => {
            const groupList = groupedItems[groupName] || [];
            if (groupList.length === 0) return null;
            return (
              <div key={groupName} className="space-y-2">
                <div className="flex items-center gap-2 px-1">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                    {groupName}
                  </h3>
                  <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-sky-100 dark:bg-sky-900/40 text-sky-700 dark:text-sky-300">
                    {groupList.length}
                  </span>
                </div>
                {stashViewMode === 'grid' ? (
                  <div
                    data-list-container
                    className={`grid gap-2.5 ${
                      stashGridDensity === 'compact' ? 'grid-stash-compact' : 'grid-stash-comfortable'
                    }`}
                  >
                    {groupList.map(mat => (
                      <InventoryCard
                        key={mat.itemId}
                        {...mat}
                        itemInfo={itemsInfo[mat.itemId]}
                        refinerLevel={refinerLevel}
                        plannedQuantity={plannedMap.get(mat.itemId)}
                        isExiting={isExiting(mat.itemId)}
                        onHoldStart={() => handleHoldStart(mat.itemId)}
                        onHoldEnd={() => handleHoldEnd(mat.itemId)}
                        onIncrement={() => handleIncrementItem(mat.itemId, mat.owned, mat.required)}
                        onDecrement={() => handleDecrementItem(mat.itemId, mat.owned, mat.required)}
                        onSet={val => handleSetItemCount(mat.itemId, val, mat.required, mat.owned)}
                        onOpenDetail={() => {
                          const info = itemsInfo[mat.itemId] ?? {
                            id: mat.itemId,
                            name: mat.itemId,
                            description: '',
                            icon: null,
                            rarity: 'Common',
                            item_type: 'Material',
                            subcategory: null,
                            value: 0,
                            workbench: null,
                            loot_area: null,
                            stack_size: null,
                          };
                          setSelectedItemForDetail(info);
                        }}
                      />
                    ))}
                  </div>
                ) : (
                  <div data-list-container="compact" className="flex flex-col gap-2">
                    {groupList.map(mat => (
                      <InventoryListItem
                        key={mat.itemId}
                        {...mat}
                        itemInfo={itemsInfo[mat.itemId]}
                        refinerLevel={refinerLevel}
                        dependencies={dependenciesMap.get(mat.itemId) ?? []}
                        plannedQuantity={plannedMap.get(mat.itemId)}
                        isExiting={isExiting(mat.itemId)}
                        onHoldStart={() => handleHoldStart(mat.itemId)}
                        onHoldEnd={() => handleHoldEnd(mat.itemId)}
                        onIncrement={() => handleIncrementItem(mat.itemId, mat.owned, mat.required)}
                        onDecrement={() => handleDecrementItem(mat.itemId, mat.owned, mat.required)}
                        onSet={val => handleSetItemCount(mat.itemId, val, mat.required, mat.owned)}
                        onOpenDetail={() => {
                          const info = itemsInfo[mat.itemId] ?? {
                            id: mat.itemId,
                            name: mat.itemId,
                            description: '',
                            icon: null,
                            rarity: 'Common',
                            item_type: 'Material',
                            subcategory: null,
                            value: 0,
                            workbench: null,
                            loot_area: null,
                            stack_size: null,
                          };
                          setSelectedItemForDetail(info);
                        }}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : stashViewMode === 'grid' ? (
        <div
          data-list-container
          className={`grid gap-2.5 ${
            stashGridDensity === 'compact' ? 'grid-stash-compact' : 'grid-stash-comfortable'
          }`}
        >
          {processedItems.map(mat => (
            <InventoryCard
              key={mat.itemId}
              {...mat}
              itemInfo={itemsInfo[mat.itemId]}
              refinerLevel={refinerLevel}
              plannedQuantity={plannedMap.get(mat.itemId)}
              isExiting={isExiting(mat.itemId)}
              onHoldStart={() => handleHoldStart(mat.itemId)}
              onHoldEnd={() => handleHoldEnd(mat.itemId)}
              onIncrement={() => handleIncrementItem(mat.itemId, mat.owned, mat.required)}
              onDecrement={() => handleDecrementItem(mat.itemId, mat.owned, mat.required)}
              onSet={val => handleSetItemCount(mat.itemId, val, mat.required, mat.owned)}
              onOpenDetail={() => {
                const info = itemsInfo[mat.itemId] ?? {
                  id: mat.itemId,
                  name: mat.itemId,
                  description: '',
                  icon: null,
                  rarity: 'Common',
                  item_type: 'Material',
                  subcategory: null,
                  value: 0,
                  workbench: null,
                  loot_area: null,
                  stack_size: null,
                };
                setSelectedItemForDetail(info);
              }}
            />
          ))}
        </div>
      ) : (
        <div data-list-container="compact" className="flex flex-col gap-2">
          {processedItems.map(mat => (
            <InventoryListItem
              key={mat.itemId}
              {...mat}
              itemInfo={itemsInfo[mat.itemId]}
              refinerLevel={refinerLevel}
              dependencies={dependenciesMap.get(mat.itemId) ?? []}
              plannedQuantity={plannedMap.get(mat.itemId)}
              isExiting={isExiting(mat.itemId)}
              onHoldStart={() => handleHoldStart(mat.itemId)}
              onHoldEnd={() => handleHoldEnd(mat.itemId)}
              onIncrement={() => handleIncrementItem(mat.itemId, mat.owned, mat.required)}
              onDecrement={() => handleDecrementItem(mat.itemId, mat.owned, mat.required)}
              onSet={val => handleSetItemCount(mat.itemId, val, mat.required, mat.owned)}
              onOpenDetail={() => {
                const info = itemsInfo[mat.itemId] ?? {
                  id: mat.itemId,
                  name: mat.itemId,
                  description: '',
                  icon: null,
                  rarity: 'Common',
                  item_type: 'Material',
                  subcategory: null,
                  value: 0,
                  workbench: null,
                  loot_area: null,
                  stack_size: null,
                };
                setSelectedItemForDetail(info);
              }}
            />
          ))}
        </div>
      )}

      {processedItems.length === 0 && visibleActions.length === 0 && (
        <div className="py-20 text-center text-gray-500 italic text-sm">
          {t('stash.noMaterialsFound')}
        </div>
      )}

      {/* Modale con la vista completa di dettaglio del fabbisogno e ricerca oggetto */}
      {selectedItemForDetail && (
        <StashItemDetailSheet
          item={selectedItemForDetail}
          owned={inventory[selectedItemForDetail.id] ?? 0}
          required={totalRequired[selectedItemForDetail.id] ?? 0}
          refinerLevel={refinerLevel}
          dependencies={dependenciesMap.get(selectedItemForDetail.id) ?? []}
          onClose={() => setSelectedItemForDetail(null)}
          onOpenOverrides={onOpenOverrides}
        />
      )}
    </PageLayout>
  );
};
