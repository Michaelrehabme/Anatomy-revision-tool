import { describe, expect, it } from 'vitest';
import { ALL_IMAGES, ALL_STRUCTURES } from '../../data/seed';
import { anatomyContentFrom } from '../../hooks/useAnatomyContent';
import { areasOf } from '../../types/structure';
import { buildGamePool } from '../pool';

const content = anatomyContentFrom(ALL_STRUCTURES, ALL_IMAGES);
const base = { areas: [], categories: [], allowedCategories: ['muscle', 'bone', 'landmark', 'ligament', 'joint'] as const, seed: 7 };

describe('buildGamePool', () => {
  it('returns at most `count`, only the asked kinds', () => {
    for (const kinds of [['choice'], ['tap'], ['typed'], ['choice', 'tap']] as const) {
      const pool = buildGamePool(content, { ...base, allowedCategories: [...base.allowedCategories], kinds: [...kinds], entitledAreas: ['shoulder', 'hip'], count: 12 });
      expect(pool.length).toBeGreaterThan(0);
      expect(pool.length).toBeLessThanOrEqual(12);
      pool.forEach((q) => expect(kinds).toContain(q.kind));
    }
  });

  it('never asks outside the entitled areas', () => {
    const pool = buildGamePool(content, { ...base, allowedCategories: [...base.allowedCategories], areas: ['hip'], kinds: ['choice', 'tap', 'typed'], entitledAreas: ['shoulder'], count: 60 });
    expect(pool.length).toBeGreaterThan(0);
    for (const q of pool) {
      const s = content.structuresById.get(q.structureId)!;
      expect(areasOf(s)).toContain('shoulder');
    }
  });

  it('spreads questions across structures before repeating one', () => {
    const pool = buildGamePool(content, { ...base, allowedCategories: [...base.allowedCategories], kinds: ['choice'], entitledAreas: ['shoulder'], count: 15 });
    expect(new Set(pool.map((q) => q.structureId)).size).toBe(pool.length);
  });

  it('mixes kinds when several are asked', () => {
    const pool = buildGamePool(content, { ...base, allowedCategories: [...base.allowedCategories], kinds: ['choice', 'tap'], entitledAreas: ['shoulder'], count: 10 });
    expect(new Set(pool.map((q) => q.kind))).toEqual(new Set(['choice', 'tap']));
  });

  it('typed questions take the hints the game sets', () => {
    const pool = buildGamePool(content, { ...base, allowedCategories: [...base.allowedCategories], kinds: ['typed'], entitledAreas: ['shoulder'], count: 5, typedHints: 'none' });
    pool.forEach((q) => q.kind === 'typed' && expect(q.hints).toBe('none'));
  });
});
