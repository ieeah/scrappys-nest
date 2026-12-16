import { AlertTriangle, ArrowLeft, Check, Gift } from 'lucide-react';
import { useAppStore } from '@/store';
import type { List } from '@/types';
import { useTranslation, getItemName, getListName, getActionLabel } from '@/i18n';
import { SectionHeader } from '@/components/SectionHeader';
import { IconButton } from '@/components/IconButton';
import { LevelPills } from '@/components/LevelPills';
import { ActionCheckbox } from '@/components/ActionCheckbox';
import { AddToRaidPlanButton } from '@/components/AddToRaidPlanButton';
import { TieredActionTimeline } from '@/components/TieredActionTimeline';
import { RewardBadge } from '@/components/RewardBadge';
import { iconUrl } from '@/lib/icons';
import { getRarityStyles } from '@/lib/rarity';
import { getBaseLevel, isActionWindowOpen } from '@/lib/lists';
import { cascadeEffects, describeRequirements, levelBlocker } from '@/lib/levelRequirements';
import { RequirementChips } from '@/components/RequirementChips';
import { useLevelGuard } from '@/hooks/useLevelGuard';
import { isListExpired } from '@/lib/expiration';
import { cn } from '@/lib/cn';
import { PageLayout } from '@/components/PageLayout';

/** Full-screen overview of one list: every level, its items and actions. */
export const ListDetailPage = ({ listId, onBack }: {
  listId: string;
  onBack: () => void;
}) => {
  const { t } = useTranslation();
  const store = useAppStore();
  const list = store.getAllLists().find(l => l.id === listId);

  if (!list) {
    return (
      <PageLayout
        headerSlot={
          <SectionHeader
            title={t('lists.notFound')}
            leading={
              <IconButton onClick={onBack} title={t('common.back')}>
                <ArrowLeft size={14} className="text-gray-500" />
              </IconButton>
            }
          />
        }
      >
        <div />
      </PageLayout>
    );
  }

  return <ListDetailBody list={list} onBack={onBack} />;
};

const ListDetailBody = ({ list, onBack }: { list: List; onBack: () => void }) => {
  const { t, language } = useTranslation();
  const store = useAppStore();
  const expired = isListExpired(list);
  const current = store.currentLevels[list.id] ?? 0;
  const selected = store.targetLevels[list.id] ?? [];
  const baseLevel = getBaseLevel(list);
  const levels = [...list.levels].sort((a, b) => a.level - b.level);

  const allLists = store.getAllLists();
  const listNameOf = (listId: string) => {
    const found = allLists.find(l => l.id === listId);
    return found ? getListName(found, language) : listId;
  };
  const isRequiredListExpired = (listId: string) => {
    const found = allLists.find(l => l.id === listId);
    return found ? isListExpired(found) : false;
  };
  const guard = useLevelGuard({
    current,
    levelBlocker: (level) => levelBlocker(list, current, level, store.currentLevels, listNameOf),
    cascadeFor: (level) => cascadeEffects(allLists, store.currentLevels, list.id, level, listNameOf),
    onCascadeConfirmed: (level) => store.setModuleCurrentLevel(list.id, level, false),
  });
  const setCurrent = (v: number) => {
    if (!guard.check(v)) return;
    store.setModuleCurrentLevel(list.id, v, v > current);
  };

  return (
    <PageLayout
      headerSlot={
        <>
          <SectionHeader
            title={getListName(list, language)}
            leading={<IconButton onClick={onBack} title={t('common.back')}><ArrowLeft size={14} className="text-gray-500" /></IconButton>}
          />
          <div className="mt-3">
            <p className="text-[10px] font-bold uppercase text-gray-400 mb-2">{t('benches.current')}</p>
            <LevelPills
              min={baseLevel}
              max={list.maxLevel}
              value={current}
              activeClass="bg-blue-500 text-white"
              ariaLabel={lvl => `${t('benches.current')} ${lvl}`}
              onChange={setCurrent}
            />
          </div>
        </>
      }
    >
      <div className="space-y-3">
        {expired && (
          <div className="p-3.5 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 rounded-2xl flex items-start gap-2.5">
            <AlertTriangle size={18} className="text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-red-700 dark:text-red-300">{t('lists.expired')}</p>
              <p className="text-[11px] text-red-600/90 dark:text-red-400/90 mt-0.5 leading-relaxed">
                {t('lists.expiredNotice')}
              </p>
            </div>
          </div>
        )}
        {levels.map(lvl => {
          const done = lvl.level <= current;
          const inWindow = isActionWindowOpen(lvl.level, current);
          const inObjectives = selected.includes(lvl.level);
          return (
            <div key={lvl.level}
              className={cn(
                'border rounded-[20px] p-3',
                done ? 'border-green-200 dark:border-green-900/50 bg-green-50/40 dark:bg-green-900/10'
                     : 'border-gray-200 dark:border-gray-800',
              )}>
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs font-bold uppercase text-gray-400 tracking-wider">{t('benches.level')} {lvl.level}</span>
                  {done && (
                    <span className="flex items-center gap-1 text-[10px] font-bold text-green-600 dark:text-green-400">
                      <Check size={12} strokeWidth={3} /> {t('common.done')}
                    </span>
                  )}
                </div>
                <button onClick={() => store.toggleTargetLevel(list.id, lvl.level)}
                  className={cn(
                    'text-[10px] font-bold uppercase px-2.5 py-1 rounded-full transition-colors shrink-0',
                    inObjectives ? 'bg-green-500 text-white' : 'bg-gray-100 dark:bg-gray-800 text-gray-500',
                  )}>
                  {inObjectives ? t('benches.target') : t('common.none')}
                </button>
              </div>

              {(lvl.requires?.length ?? 0) > 0 && (
                <RequirementChips
                  requirements={describeRequirements(lvl.requires, store.currentLevels, listNameOf, isRequiredListExpired)}
                  onComplete={store.completeRequirement}
                  className={cn(lvl.requirementItemIds.length > 0 && 'mb-2.5')}
                />
              )}

              {lvl.requirementItemIds.length > 0 && (
                <div className="space-y-2">
                  {lvl.requirementItemIds.map(req => {
                    const info = store.itemsInfo[req.itemId];
                    const itemName = getItemName(info, language) || req.itemId;
                    const { color } = getRarityStyles(info?.rarity ?? '');
                    const owned = store.inventory[req.itemId] ?? 0;
                    const enough = done || owned >= req.quantity;
                    return (
                      <div key={req.itemId} className="flex items-center gap-2.5">
                        <div className="relative w-9 h-9 rounded-xl overflow-hidden bg-gray-50 dark:bg-gray-800 flex items-center justify-center shrink-0">
                          {info?.icon
                            ? <img src={iconUrl(info.icon)} alt={itemName} loading="lazy" decoding="async" className="max-w-[85%] max-h-[85%] object-contain" />
                            : <span className="text-[7px] text-gray-400">{req.itemId}</span>}
                          <div className={cn('absolute bottom-0 left-0 right-0 h-1', color)} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-sm font-semibold truncate">{itemName}</span>
                            {req.rewards && req.rewards.length > 0 && (
                              <span className="flex items-center gap-1 flex-wrap">
                                {req.rewards.map((r, rIdx) => (
                                  <RewardBadge key={rIdx} reward={r} size="xs" obtained={enough} />
                                ))}
                              </span>
                            )}
                          </div>
                        </div>
                        <span className={cn(
                          'text-xs font-bold font-mono shrink-0',
                          enough ? 'text-green-600 dark:text-green-400' : 'text-gray-400',
                        )}>
                          {done ? `${req.quantity}` : `${Math.min(owned, req.quantity)}/${req.quantity}`}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              {(lvl.actions?.length ?? 0) > 0 && (
                <div className={cn('space-y-1', lvl.requirementItemIds.length > 0 && 'mt-3 pt-2.5 border-t border-gray-100 dark:border-gray-800')}>
                  {lvl.actions!.map(action => {
                    const actionLabel = getActionLabel(action, language);
                    const actionChecked = done || (store.checkedActions[`${list.id}|${lvl.level}|${action.id}`] ?? false);
                    return (
                      <div key={action.id} className="flex items-center gap-2">
                        <div className="flex-1 min-w-0">
                          <ActionCheckbox
                            label={actionLabel}
                            checked={actionChecked}
                            onToggle={inWindow ? () => store.toggleAction(list.id, lvl.level, action.id) : undefined}
                            disabled={!inWindow}
                            rewards={action.rewards}
                            maps={action.maps}
                            carryItems={action.carryItems}
                          />
                        </div>
                        {inWindow && !actionChecked && (
                          <AddToRaidPlanButton
                            name={actionLabel}
                            target={{
                              kind: 'action',
                              text: actionLabel,
                              source: { listId: list.id, level: lvl.level, actionId: action.id },
                            }}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {(lvl.tieredActions?.length ?? 0) > 0 && (
                <div className={cn('space-y-2.5', (lvl.requirementItemIds.length > 0 || (lvl.actions?.length ?? 0) > 0) && 'mt-3 pt-2.5 border-t border-gray-100 dark:border-gray-800')}>
                  {lvl.tieredActions!.map(tiered => (
                    <TieredActionTimeline
                      key={tiered.id}
                      tieredAction={tiered}
                      listId={list.id}
                      levelNum={lvl.level}
                      disabled={!inWindow}
                    />
                  ))}
                </div>
              )}

              {(lvl.rewards?.length ?? 0) > 0 && (
                <div className={cn('space-y-2', (lvl.requirementItemIds.length > 0 || (lvl.actions?.length ?? 0) > 0 || (lvl.tieredActions?.length ?? 0) > 0) && 'mt-3 pt-2.5 border-t border-gray-100 dark:border-gray-800')}>
                  <p className="text-[10px] font-bold uppercase text-gray-400 tracking-wider flex items-center gap-1">
                    <Gift size={12} className="text-violet-500" /> {t('lists.rewards')}
                  </p>
                  <div className="space-y-1.5">
                    {lvl.rewards!.map((reward, rIdx) => (
                      <RewardBadge key={rIdx} reward={reward} size="md" obtained={done} />
                    ))}
                  </div>
                </div>
              )}

              {lvl.requirementItemIds.length === 0 && (lvl.actions?.length ?? 0) === 0 && (lvl.rewards?.length ?? 0) === 0 && (
                <p className="text-xs text-gray-400 italic">{t('customLists.emptyStage')}</p>
              )}
            </div>
          );
        })}
      </div>
    </PageLayout>
  );
};

