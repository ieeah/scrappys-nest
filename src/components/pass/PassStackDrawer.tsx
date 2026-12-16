import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronRight } from 'lucide-react';
import type { ItemInfo } from '@/types';
import { useAppStore } from '@/store';
import { useTranslation, getItemName } from '@/i18n';
import { Drawer } from '@/components/Drawer';
import { ItemCardFrameV2 } from '@/components/ItemCardFrameV2';
import { CategoryBadge } from '@/components/CategoryBadge';
import { ItemDetailContent, ItemDetailHeader } from '@/components/ItemDetailSheet';
import { useItemDetailNavigation } from '@/hooks/useItemDetailNavigation';
import { getOutfitPart, outfitPartLabelKey } from '@/lib/outfitParts';
import { getTrackName } from '@/lib/rewardPass';
import { getRarityText } from '@/lib/rarity';
import { backToList, openRewardDetail, type PassStackDrawerState } from '@/lib/passStackDrawer';
import { cn } from '@/lib/cn';

type PassStackDrawerProps = {
  state: PassStackDrawerState;
  onChange: (next: PassStackDrawerState) => void;
  /** Chiude tutto (Esc, tap fuori, X): riaprendo si riparte dalla lista. */
  onClose: () => void;
};

type DetailViewProps = {
  item: ItemInfo;
  /** Contenitore nell'intestazione del Drawer in cui portare il titolo del dettaglio. */
  headerEl: HTMLElement | null;
  onClose: () => void;
};

/**
 * Vista dettaglio: si monta solo quando serve (la cronologia varianti nasce qui e muore al «Indietro»).
 * Titolo nell'intestazione del Drawer (portale), contenuto in un proprio scroller.
 */
const PassStackDetailView = ({ item, headerEl, onClose }: DetailViewProps) => {
  const nav = useItemDetailNavigation(item);
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Al cambio vista il focus passa all'intestazione del dettaglio
  useLayoutEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  return (
    <>
      {headerEl &&
        createPortal(
          <ItemDetailHeader item={nav.activeItem} onClose={onClose} headingRef={headingRef} />,
          headerEl,
        )}
      <div className="absolute inset-0 overflow-y-auto overscroll-contain px-5 pb-8">
        <ItemDetailContent nav={nav} />
      </div>
    </>
  );
};

/**
 * Drawer delle ricompense stackate di un livello del Reward Pass (#184, ADR 011): un solo overlay con
 * due viste interne, elenco e dettaglio. La lista resta montata (inerte e nascosta nel dettaglio) così
 * lo scroll si conserva e il pannello non si ri-anima; l'altezza è fissa per non saltare fra le viste.
 */
export const PassStackDrawer = ({ state, onChange, onClose }: PassStackDrawerProps) => {
  const { t, language } = useTranslation();
  const itemsInfo = useAppStore((s) => s.itemsInfo);
  const { view } = state;
  const isDetail = view.step === 'detail';

  const [headerEl, setHeaderEl] = useState<HTMLDivElement | null>(null);
  const listHeadingRef = useRef<HTMLHeadingElement>(null);
  const listScrollerRef = useRef<HTMLDivElement>(null);
  const rowRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const savedScrollTop = useRef(0);
  const fromIndexRef = useRef(0);
  const prevStep = useRef(view.step);

  const listTitle = t('rewardPass.stackDrawerTitle', {
    level: state.level,
    track: getTrackName(state.track, language),
  });

  const openDetail = (info: ItemInfo, index: number) => {
    savedScrollTop.current = listScrollerRef.current?.scrollTop ?? 0;
    fromIndexRef.current = index;
    onChange(openRewardDetail(state, info, index));
  };

  // Ritorno alla lista: ripristina lo scroll (se `content-visibility` lo ha azzerato) e riporta il focus sulla riga di partenza
  useLayoutEffect(() => {
    if (prevStep.current === view.step) return;
    prevStep.current = view.step;
    if (view.step !== 'list') return;
    const scroller = listScrollerRef.current;
    if (scroller && scroller.scrollTop !== savedScrollTop.current) scroller.scrollTop = savedScrollTop.current;
    (rowRefs.current[fromIndexRef.current] ?? listHeadingRef.current)?.focus({ preventScroll: true });
  }, [view.step]);

  return (
    <Drawer
      from="bottom"
      title={view.step === 'detail' ? getItemName(view.item, language) : listTitle}
      titleSlot={
        <>
          {!isDetail && (
            <h2 ref={listHeadingRef} tabIndex={-1} className="text-base font-bold truncate focus:outline-none">
              {listTitle}
            </h2>
          )}
          {/* Contenitore vuoto per React: ci porta il titolo la vista dettaglio */}
          <div ref={setHeaderEl} className={cn('min-w-0 flex-1', !isDetail && 'hidden')} />
        </>
      }
      onBack={isDetail ? () => onChange(backToList(state)) : undefined}
      backLabel={t('rewardPass.stackBackToList', { level: state.level })}
      scrollBody={false}
      onClose={onClose}
    >
      <p role="status" aria-live="polite" className="sr-only">
        {view.step === 'detail'
          ? t('rewardPass.stackViewDetail', { name: getItemName(view.item, language) })
          : t('rewardPass.stackViewList', { level: state.level })}
      </p>

      {/* Altezza stabile fra le viste; ognuna ha il proprio scroller */}
      <div className="relative h-[min(70dvh,40rem)] flex-none">
        {/* La lista resta montata: `display:none` azzererebbe lo scroll, quindi `content-visibility` (+ `invisible` come ripiego) */}
        <div
          ref={listScrollerRef}
          inert={isDetail}
          className={cn(
            'absolute inset-0 overflow-y-auto overscroll-contain px-4 pb-6',
            isDetail && 'invisible [content-visibility:hidden]',
          )}
        >
          <div className="space-y-2 pb-4">
            {state.rewards.map((reward, i) => {
              const info = itemsInfo[reward.itemId];
              const name = info ? getItemName(info, language) || reward.itemId : reward.itemId;
              const part = getOutfitPart(info);
              const partLabel = part ? t(outfitPartLabelKey(part)) : '';
              return (
                <button
                  key={i}
                  ref={(el) => {
                    rowRefs.current[i] = el;
                  }}
                  type="button"
                  disabled={!info}
                  onClick={() => info && openDetail(info, i)}
                  className="w-full min-h-11 flex items-center gap-3 p-2.5 rounded-2xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700 hover:border-purple-400/60 text-left cursor-pointer disabled:opacity-60 disabled:cursor-default transition-colors active:scale-95 disabled:active:scale-100"
                >
                  <div className="relative w-12 h-12 shrink-0">
                    <ItemCardFrameV2
                      icon={info?.icon}
                      alt={name}
                      rarity={info?.rarity}
                      itemType={info?.item_type}
                      subcategory={info?.subcategory}
                      fallbackText={reward.itemId}
                      thumb
                      borderRadius={12}
                      className="w-full h-full bg-[#080a18]"
                      categoryBadge={<CategoryBadge itemType={info?.item_type} subcategory={info?.subcategory} bare />}
                      barRightSlot={reward.quantity > 1 ? `×${reward.quantity}` : undefined}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={cn('text-sm font-bold truncate', info?.rarity ? getRarityText(info.rarity) : 'text-gray-900 dark:text-white')}>
                      {name}
                    </p>
                    <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                      {partLabel && <span>{partLabel}</span>}
                      {reward.quantity > 1 && <span>×{reward.quantity}</span>}
                    </div>
                  </div>
                  {info && <ChevronRight size={16} className="shrink-0 text-gray-400" />}
                </button>
              );
            })}
          </div>
        </div>

        {view.step === 'detail' && <PassStackDetailView item={view.item} headerEl={headerEl} onClose={onClose} />}
      </div>
    </Drawer>
  );
};
