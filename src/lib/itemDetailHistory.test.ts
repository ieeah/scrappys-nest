import { describe, it, expect } from 'vitest';
import { pushHistory, popHistory } from './itemDetailHistory';

describe('itemDetailHistory', () => {
  it('pushHistory aggiunge in cima senza mutare l\'originale', () => {
    const h = ['a'] as const;
    const next = pushHistory(h, 'b');
    expect(next).toEqual(['a', 'b']);
    expect(h).toEqual(['a']);
  });

  it('popHistory rimuove l\'ultimo elemento', () => {
    expect(popHistory(['a', 'b', 'c'])).toEqual(['a', 'b']);
  });

  it('popHistory non scende mai sotto 1 elemento', () => {
    const h = ['a'];
    expect(popHistory(h)).toBe(h);
    expect(popHistory(popHistory(['a', 'b']))).toEqual(['a']);
  });
});
