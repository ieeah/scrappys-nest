import { describe, it, expect } from 'vitest';
import type { ItemInfo } from '@/types';
import { backToList, openRewardDetail, openStackDrawer, type PassRewardItem, type PassTrackItem } from './passStackDrawer';

const track = { id: 'free', name: 'Free', locked: false } as unknown as PassTrackItem;
const rewards = [
  { itemId: 'a', quantity: 1 },
  { itemId: 'b', quantity: 2 },
] as unknown as PassRewardItem[];
const item = { id: 'b', name: 'B' } as unknown as ItemInfo;

describe('passStackDrawer', () => {
  it('openStackDrawer parte dalla vista elenco', () => {
    const s = openStackDrawer(7, track, rewards);
    expect(s.view).toEqual({ step: 'list' });
    expect(s.level).toBe(7);
    expect(s.rewards).toBe(rewards);
  });

  it('openRewardDetail conserva fromIndex e l\'oggetto, senza toccare il resto', () => {
    const s = openStackDrawer(7, track, rewards);
    const d = openRewardDetail(s, item, 1);
    expect(d.view).toEqual({ step: 'detail', item, fromIndex: 1 });
    expect(d.level).toBe(7);
    expect(d.track).toBe(track);
    expect(d.rewards).toBe(rewards);
    expect(s.view).toEqual({ step: 'list' });
  });

  it('backToList torna all\'elenco mantenendo livello, traccia e ricompense', () => {
    const d = openRewardDetail(openStackDrawer(3, track, rewards), item, 0);
    const b = backToList(d);
    expect(b.view).toEqual({ step: 'list' });
    expect(b.rewards).toBe(rewards);
    expect(b.level).toBe(3);
  });
});
