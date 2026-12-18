import { describe, expect, it } from 'vitest';
import { ALL_STRUCTURES } from '../../data/seed';
import { createRng } from '../../lib/rng';
import { botCluePlan, buildClueRounds, clueCandidates, clueOrder, cluePoints, isClueGuessRight } from '../clues';

describe('Clue Ladder', () => {
  it('builds rounds with all four clues, in the chosen order', () => {
    const rounds = buildClueRounds(ALL_STRUCTURES, ['hip'], 6, 0, createRng(1));
    expect(rounds).toHaveLength(6);
    for (const r of rounds) {
      expect(r.clues.map((c) => c.kind)).toEqual(['origin', 'insertion', 'nerve', 'action']);
      for (const c of r.clues) expect(c.text.trim()).not.toBe('');
    }
    expect(new Set(rounds.map((r) => r.structureId)).size).toBe(6);
  });

  it('offers action-first and mixed orders', () => {
    expect(clueOrder(1, createRng(1))).toEqual(['action', 'nerve', 'insertion', 'origin']);
    expect([...clueOrder(2, createRng(7))].sort()).toEqual(['action', 'insertion', 'nerve', 'origin']);
  });

  it('only uses muscles in the chosen areas', () => {
    const hip = clueCandidates(ALL_STRUCTURES, ['hip']);
    expect(hip.length).toBeGreaterThan(5);
    expect(hip.every((m) => m.category === 'muscle')).toBe(true);
  });

  it('scores 4, 3, 2, 1 by clues shown', () => {
    expect([1, 2, 3, 4].map(cluePoints)).toEqual([4, 3, 2, 1]);
  });

  it('marks guesses with the app’s spelling grace and aliases', () => {
    const [round] = buildClueRounds(ALL_STRUCTURES, ['hip'], 40, 0, createRng(1)).filter((r) => /tensor fasciae latae/i.test(r.name));
    expect(round).toBeDefined();
    expect(isClueGuessRight(round, 'TFL')).toBe(true);
    expect(isClueGuessRight(round, 'tensor fascia latae')).toBe(true);
    expect(isClueGuessRight(round, 'gluteus medius')).toBe(false);
    expect(isClueGuessRight(round, '  ')).toBe(false);
  });

  it('has better bots guess earlier and more often right', () => {
    const avg = (level: 'novice' | 'master') => {
      const rng = createRng(3);
      const plans = Array.from({ length: 400 }, () => botCluePlan(level, rng));
      return { clue: plans.reduce((s, p) => s + p.clue, 0) / plans.length, right: plans.filter((p) => p.correct).length / plans.length };
    };
    const novice = avg('novice');
    const master = avg('master');
    expect(master.clue).toBeLessThan(novice.clue);
    expect(master.right).toBeGreaterThan(novice.right);
    expect(novice.clue).toBeLessThanOrEqual(4);
  });
});
