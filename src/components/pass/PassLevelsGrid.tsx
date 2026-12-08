import { Fragment, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Check, ChevronRight, Lock } from 'lucide-react';
import type { ItemInfo, PassList } from '@/types';
import { useAppStore } from '@/store';
import { useTranslation, getItemName } from '@/i18n';
import { ItemCardFrameV2 } from '@/components/ItemCardFrameV2';
import { CategoryBadge } from '@/components/CategoryBadge';
import { OutfitPartBadge } from '@/components/pass/OutfitPartBadge';
import { CornerBadge } from '@/components/pass/CornerBadge';
import { Drawer } from '@/components/Drawer';
import { getOutfitPart, outfitPartLabelKey, outfitPartFrameClass } from '@/lib/outfitParts';
import { ItemDetailSheet } from '@/components/ItemDetailSheet';
import { getTrackName } from '@/lib/rewardPass';
import { getRarityText } from '@/lib/rarity';
import { cn } from '@/lib/cn';

type PassTrackItem = PassList['tracks'][number];
type PassRewardItem = NonNullable<PassList['levels'][number]['rewards']>[number];
type StackDrawerState = {
  level: number;
  track: PassTrackItem;
  rewards: PassRewardItem[];
};

type PassLevelsGridProps = {
  pass: PassList;
  /** Tier raggiunto: i livelli fino a questo sono mostrati disabilitati. 0 se non iniziato. */
  reached: number;
  hiddenTracks: ReadonlySet<string>;
  /** Presente solo per il pass attivo: tocca un livello per segnarlo come raggiunto. */
  onSetTier?: (level: number) => void;
  /** All'apertura scorre al livello impostato (default: true). */
  scrollToLevel?: boolean;
  /** @deprecated mantenuto per retrocompatibilità */
  scrollToNext?: boolean;
};

/**
 * Sfondo «spaziale» del pass del gioco, adattato al mobile: notte profonda, alone e poche stelle. Sta in un
 * livello `sticky` alto quanto la finestra: scorrono solo i livelli, lo sfondo resta fermo nel riquadro.
 */
const STARS_LAYER: CSSProperties = {
  backgroundImage: [
    'radial-gradient(1px 1px at 12px 20px, rgba(255,255,255,0.55), transparent)',
    'radial-gradient(1px 1px at 74px 92px, rgba(255,255,255,0.4), transparent)',
    'radial-gradient(1.5px 1.5px at 124px 44px, rgba(255,255,255,0.5), transparent)',
  ].join(', '),
  backgroundSize: '160px 130px, 160px 130px, 160px 130px',
};

/** Tier del pass del gioco: ognuno tinge alone, anello e pillole dei livelli (il cerchio resta blu notte). */
const TIER_COUNT = 5;
const TIER_THEMES = [
  { rgb: '80, 96, 230', pill: '#ffffff' }, // indaco
  { rgb: '60, 150, 200', pill: '#38d0f0' }, // azzurro
  { rgb: '80, 160, 50', pill: '#34e08a' }, // verde
  { rgb: '235, 170, 20', pill: '#f5c518' }, // oro
  { rgb: '200, 50, 25', pill: '#ef3b3b' }, // rosso
] as const;

/** I tier dividono i livelli del pass in parti uguali (nel gioco: 5 × 12 = 60). Restituisce 0..4. */
const tierOf = (level: number, maxLevel: number) =>
  Math.min(TIER_COUNT - 1, Math.max(0, Math.ceil(level / Math.ceil(maxLevel / TIER_COUNT)) - 1));

/**
 * Vista del pass come nel gioco: scorrimento verticale con i livelli numerati sulla sinistra (il più
 * livello 1 in cima) e le tracce affiancate, ogni ricompensa come icona dell'oggetto; quelle delle tracce
 * a pagamento hanno il lucchetto. I livelli già raggiunti sono disabilitati, il prossimo è evidenziato.
 */
export const PassLevelsGrid = ({
  pass,
  reached,
  hiddenTracks,
  onSetTier,
  scrollToLevel = true,
  scrollToNext,
}: PassLevelsGridProps) => {
  const { t, language } = useTranslation();
  const itemsInfo = useAppStore((s) => s.itemsInfo);
  const refinerLevel = useAppStore((s) => s.getRefinerLevel());
  const [detail, setDetail] = useState<ItemInfo | null>(null);
  const [stackDrawer, setStackDrawer] = useState<StackDrawerState | null>(null);
  const tracks = useMemo(() => pass.tracks.filter((tr) => !hiddenTracks.has(tr.id)), [pass.tracks, hiddenTracks]);
  const levels = useMemo(() => [...pass.levels].sort((a, b) => a.level - b.level), [pass.levels]);
  const nextLevel = Math.min(reached + 1, pass.maxLevel);
  const targetLevel = reached > 0 ? reached : 1;
  const targetRef = useRef<HTMLDivElement | null>(null);
  const firstTrackId = pass.tracks[0]?.id;
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [activeTier, setActiveTier] = useState(() => tierOf(1, pass.maxLevel));
  const hasScrolledRef = useRef(false);

  useEffect(() => {
    hasScrolledRef.current = false;
  }, [pass.id]);

  useEffect(() => {
    const shouldScroll = scrollToLevel && (scrollToNext === undefined || scrollToNext);
    if (shouldScroll && reached > 0 && !hasScrolledRef.current && targetRef.current) {
      hasScrolledRef.current = true;
      const timer = setTimeout(() => {
        targetRef.current?.scrollIntoView({ block: 'center' });
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [scrollToLevel, scrollToNext, reached, pass.id]);

  // Il tier attivo è quello della riga che attraversa il centro della finestra (banda alta 0 px)
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActiveTier(Number((entry.target as HTMLElement).dataset.tier));
        }
      },
      { rootMargin: '-50% 0px -50% 0px' },
    );
    root.querySelectorAll('[data-tier]').forEach((row) => observer.observe(row));
    return () => observer.disconnect();
  }, [levels, tracks.length]);

  if (tracks.length === 0) {
    return <p className="p-4 text-xs text-center text-gray-400">{t('rewardPass.noTrackVisible')}</p>;
  }

  const gridStyle: CSSProperties = {
    gridTemplateColumns: `44px repeat(${tracks.length}, minmax(0, 1fr))`,
  };

  return (
    // `overflow-clip` (non `hidden`) per tenere il bordo arrotondato senza rompere lo `sticky` dello sfondo
    <div ref={rootRef} style={{ backgroundColor: '#04050d' }} className="relative rounded-[24px] border border-white/10 overflow-clip pb-1.5 text-white">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div style={STARS_LAYER} className="sticky top-0 h-dvh overflow-hidden">
          {/* Un alone per tier, sovrapposti: cambiare tier è una dissolvenza di opacità */}
          {TIER_THEMES.map((theme, i) => (
            <div
              key={i}
              className="absolute inset-0 transition-opacity duration-700 ease-in-out"
              style={{
                opacity: i === activeTier ? 1 : 0,
                backgroundImage: [
                  `radial-gradient(ellipse 80% 38% at 78% 6%, rgba(${theme.rgb}, 0.28), transparent 70%)`,
                  `radial-gradient(ellipse 70% 30% at 8% 96%, rgba(${theme.rgb}, 0.18), transparent 70%)`,
                ].join(', '),
              }}
            />
          ))}
          {/* Anello decorativo dello sfondo del gioco, con il bagliore del tier */}
          {TIER_THEMES.map((theme, i) => (
            <div
              key={i}
              className="absolute -right-1/3 top-[10%] aspect-square w-[110%] rounded-full border transition-opacity duration-700 ease-in-out"
              style={{
                opacity: i === activeTier ? 1 : 0,
                borderColor: `rgba(${theme.rgb}, 0.6)`,
                boxShadow: `0 0 70px 6px rgba(${theme.rgb}, 0.35), inset 0 0 40px rgba(${theme.rgb}, 0.2)`,
              }}
            />
          ))}
        </div>
      </div>

      {/* Binario verticale dei livelli */}
      <div aria-hidden className="pointer-events-none absolute left-[34px] top-0 bottom-0 w-0.5 bg-white/15" />

      {/* Overlay colonna Premium: usa la stessa CSS Grid delle righe così pl-4 non sposta il bordo */}
      <div aria-hidden style={gridStyle} className="pointer-events-none absolute inset-0 grid gap-2 px-3">
        <div />
        {tracks.map((track) => (
          <div key={track.id} className="relative min-w-0">
            {track.locked && (
              <div className="absolute inset-y-0 left-0 -right-3 bg-[#ffc600]/[0.08] border-l border-[#ffc600] shadow-[inset_12px_0_24px_-12px_rgba(255,198,0,0.45)]" />
            )}
          </div>
        ))}
      </div>

      <div style={gridStyle} className="relative grid items-center gap-2 px-3 py-2.5 bg-black/40 text-[10px] font-black uppercase tracking-wider text-white/60">
        <span className="text-center">{t('rewardPass.levelAbbr')}</span>
        {tracks.map((track) => (
          <span key={track.id} className={cn('min-w-0 truncate flex items-center gap-1', track.locked && 'pl-4 text-[#ffc600]')}>
            {track.locked && <Lock size={10} className="shrink-0" />}
            {getTrackName(track, language)}
          </span>
        ))}
      </div>

      {levels.map((lvl, idx) => {
        const done = lvl.level <= reached;
        const isNext = onSetTier !== undefined && lvl.level === nextLevel && reached < pass.maxLevel;
        const isTarget = lvl.level === targetLevel;
        const tier = tierOf(lvl.level, pass.maxLevel);
        return (
          <Fragment key={lvl.level}>
          {/* Divisore fra i livelli, inset come le righe */}
          {idx > 0 && <div aria-hidden className="relative mx-4 h-px bg-white/5" />}
          <div
            ref={isTarget ? targetRef : undefined}
            data-tier={tier}
            style={{ ...gridStyle, '--pill': TIER_THEMES[tier].pill } as CSSProperties}
            // raggio concentrico a quello del riquadro: 24px − 1px di bordo − 6px di margine
            className={cn(
              'relative mx-1.5 grid items-start gap-2 rounded-[17px] px-1.5 py-3 transition-colors',
              isNext && 'bg-purple-500/15 ring-2 ring-purple-400',
            )}
          >
            <div className="pt-4 flex justify-center">
              {onSetTier ? (
                <button
                  type="button"
                  onClick={() => onSetTier(lvl.level === reached ? lvl.level - 1 : lvl.level)}
                  aria-label={`${t('rewardPass.setTierHere')} (${lvl.level})`}
                  title={t('rewardPass.setTierHere')}
                  className={cn(
                    'h-8 min-w-9 px-2 rounded-full text-xs font-black flex items-center justify-center border-2 cursor-pointer',
                    done
                      ? 'bg-emerald-500 border-emerald-500 text-white'
                      : 'bg-[#0b0d1c] border-[var(--pill)] text-white hover:border-purple-400',
                  )}
                >
                  {done ? <Check size={14} strokeWidth={3} /> : lvl.level}
                </button>
              ) : (
                <span className="h-8 min-w-9 px-2 rounded-full bg-[#0b0d1c] border-2 border-[var(--pill)] text-xs font-black flex items-center justify-center">{lvl.level}</span>
              )}
            </div>

            {tracks.map((track) => {
              const rewards = (lvl.rewards ?? []).filter((r) => (r.track ?? firstTrackId) === track.id);
              const renderRewardCard = (reward: PassRewardItem, i: number, extraCount?: number) => {
                const info = itemsInfo[reward.itemId];
                const name = info ? getItemName(info, language) || reward.itemId : reward.itemId;
                const part = getOutfitPart(info);
                const partLabel = part ? t(outfitPartLabelKey(part)) : '';
                const isStack = extraCount !== undefined && extraCount > 0;
                return (
                  <button
                    key={i}
                    type="button"
                    disabled={!isStack && !info}
                    onClick={() => (isStack ? setStackDrawer({ level: lvl.level, track, rewards }) : info && setDetail(info))}
                    aria-label={
                      isStack
                        ? t('rewardPass.stackShowRewards', { count: rewards.length })
                        : `${name}${partLabel ? `, ${partLabel}` : ''}${reward.quantity > 1 ? ` ×${reward.quantity}` : ''}${track.locked ? ` (${getTrackName(track, language)})` : ''}`
                    }
                    title={isStack ? t('rewardPass.stackShowRewards', { count: rewards.length }) : (partLabel ? `${name} · ${partLabel}` : name)}
                    className={cn(
                      'relative shrink-0 cursor-pointer disabled:cursor-default rounded-[14px]',
                      isStack ? 'flex items-center' : 'w-16 h-16',
                    )}
                  >
                    <div className={cn('relative w-16 h-16 shrink-0', isStack && (extraCount >= 2 ? 'mr-5' : 'mr-2.5'))}>
                      {isStack && extraCount >= 2 && (
                        <span
                          aria-hidden
                          className={cn(
                            'pointer-events-none absolute inset-0 translate-x-5 scale-[0.90] rounded-[14px] bg-[#141930] border-2 shadow-md',
                            track.locked ? 'border-[#ffc600]/45' : 'border-white/35',
                          )}
                        />
                      )}
                      {isStack && (
                        <span
                          aria-hidden
                          className={cn(
                            'pointer-events-none absolute inset-0 translate-x-2.5 scale-[0.95] rounded-[14px] bg-[#1d2444] border-2 shadow-md',
                            track.locked ? 'border-[#ffc600]/70' : 'border-white/55',
                          )}
                        />
                      )}
                      <div className="relative z-10 w-full h-full">
                        <ItemCardFrameV2
                          icon={info?.icon}
                          alt={name}
                          rarity={info?.rarity}
                          itemType={info?.item_type}
                          subcategory={info?.subcategory}
                          fallbackText={reward.itemId}
                          thumb
                          borderRadius={14}
                          className="w-full h-full bg-[#080a18]"
                          categoryBadge={<CategoryBadge itemType={info?.item_type} subcategory={info?.subcategory} bare />}
                          barRightSlot={reward.quantity > 1 ? `×${reward.quantity}` : undefined}
                        />
                        {part && <span aria-hidden className={cn('pointer-events-none absolute -inset-1 rounded-[18px] squircle', outfitPartFrameClass(part))} />}
                        {/* Spille agli angoli, a cavallo del bordo: non coprono l'icona */}
                        {part && <span className="absolute -top-1.5 -left-1.5 z-10"><OutfitPartBadge part={part} /></span>}
                        {track.locked && (
                          <span className="absolute -top-1.5 -right-1.5 z-10">
                            <CornerBadge className="bg-sky-500"><Lock size={11} className="text-white" strokeWidth={2.75} aria-hidden /></CornerBadge>
                          </span>
                        )}
                      </div>
                    </div>
                    {isStack && (
                      <span className="ml-2 px-2.5 py-1 rounded-full bg-purple-500 text-white text-xs font-black leading-none border border-purple-300/60 shadow-[0_2px_10px_rgba(168,85,247,0.5)]">
                        +{extraCount}
                      </span>
                    )}
                  </button>
                );
              };

              return (
                <div key={track.id} className={cn('@container min-w-0', track.locked && 'pl-4', done && 'opacity-40')}>
                  {rewards.length === 0 && <span className="h-16 flex items-center text-xs text-white/20 px-1">—</span>}
                  {rewards.length === 1 && <div className="flex flex-wrap gap-3">{renderRewardCard(rewards[0], 0)}</div>}
                  {rewards.length > 1 && (
                    <>
                      <div className={cn('hidden flex-wrap gap-3', rewards.length === 2 ? '@[140px]:flex' : '@[216px]:flex')}>
                        {rewards.map((reward, i) => renderRewardCard(reward, i))}
                      </div>
                      <div className={cn('flex items-center', rewards.length === 2 ? '@[140px]:hidden' : '@[216px]:hidden')}>
                        {renderRewardCard(rewards[0], 0, rewards.length - 1)}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
          </Fragment>
        );
      })}

      {stackDrawer && (
        <Drawer
          from="bottom"
          title={t('rewardPass.stackDrawerTitle', { level: stackDrawer.level, track: getTrackName(stackDrawer.track, language) })}
          onClose={() => setStackDrawer(null)}
        >
          <div className="space-y-2 pb-4">
            {stackDrawer.rewards.map((reward, i) => {
              const info = itemsInfo[reward.itemId];
              const name = info ? getItemName(info, language) || reward.itemId : reward.itemId;
              const part = getOutfitPart(info);
              const partLabel = part ? t(outfitPartLabelKey(part)) : '';
              return (
                <button
                  key={i}
                  type="button"
                  disabled={!info}
                  onClick={() => info && setDetail(info)}
                  className="w-full flex items-center gap-3 p-2.5 rounded-2xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700 hover:border-purple-400/60 text-left cursor-pointer disabled:opacity-60 disabled:cursor-default transition-colors active:scale-[0.99]"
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
        </Drawer>
      )}

      {detail && <ItemDetailSheet item={detail} refinerLevel={refinerLevel} onClose={() => setDetail(null)} />}
    </div>
  );
};
