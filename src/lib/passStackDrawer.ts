import type { ItemInfo, PassList } from '@/types';

export type PassTrackItem = PassList['tracks'][number];
export type PassRewardItem = NonNullable<PassList['levels'][number]['rewards']>[number];

/** Vista interna del Drawer: elenco delle ricompense o dettaglio di una di esse. */
export type PassStackDrawerView =
  | { step: 'list' }
  | { step: 'detail'; item: ItemInfo; fromIndex: number };

/** Stato del Drawer delle ricompense stackate (un solo overlay, due viste interne: ADR 011). */
export type PassStackDrawerState = {
  level: number;
  track: PassTrackItem;
  rewards: PassRewardItem[];
  view: PassStackDrawerView;
};

/** Apre il Drawer sempre dalla vista elenco. */
export const openStackDrawer = (
  level: number,
  track: PassTrackItem,
  rewards: PassRewardItem[],
): PassStackDrawerState => ({ level, track, rewards, view: { step: 'list' } });

/** Passa al dettaglio di una ricompensa, ricordando la riga da cui si è partiti. */
export const openRewardDetail = (
  state: PassStackDrawerState,
  item: ItemInfo,
  fromIndex: number,
): PassStackDrawerState => ({ ...state, view: { step: 'detail', item, fromIndex } });

/** Torna all'elenco (la riga di provenienza resta nota a chi chiama tramite lo stato precedente). */
export const backToList = (state: PassStackDrawerState): PassStackDrawerState => ({
  ...state,
  view: { step: 'list' },
});
