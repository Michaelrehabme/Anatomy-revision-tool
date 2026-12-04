import { describe, it, expect } from 'vitest';
import { recentShareRight, shakyLately, withRecentAnswer, RECENT_MAX_ANSWERS } from '../recentAnswers';
import { buildReviewQueue } from '../reviewQueue';
import type { FactMastery, RecentAnswer } from '../../types/attempt';

const NOW = new Date('2026-12-04T12:00:00.000Z');
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000).toISOString();
const answers = (...list: [number, boolean][]): RecentAnswer[] => list.map(([d, correct]) => ({ at: daysAgo(d), correct }));

describe('recent answers (owner, 4 Dec 2026: the past month, not all-time)', () => {
  it('drops answers older than a month and keeps the list short', () => {
    const kept = withRecentAnswer(answers([40, false], [10, true]), true, NOW);
    expect(kept.map((a) => a.correct)).toEqual([true, true]);
    const many = Array.from({ length: 30 }, (_, i) => ({ at: daysAgo(1), correct: i % 2 === 0 }));
    expect(withRecentAnswer(many, true, NOW)).toHaveLength(RECENT_MAX_ANSWERS);
  });

  it('does not judge on fewer than five answers this month', () => {
    expect(recentShareRight(answers([4, false], [3, false], [2, false], [1, false]), NOW)).toBeNull();
    expect(shakyLately(answers([40, false], [4, false], [3, false], [2, false], [1, false]), NOW)).toBe(false);
  });

  it('judges the last five: 4 of 5 right is fine, 3 of 5 is shaky', () => {
    expect(shakyLately(answers([9, false], [7, true], [5, true], [3, true], [1, true]), NOW)).toBe(false);
    expect(shakyLately(answers([9, false], [7, false], [5, true], [3, true], [1, true]), NOW)).toBe(true);
    // Only the last five count: an early miss drops out.
    expect(shakyLately(answers([12, false], [10, false], [9, true], [7, true], [5, true], [3, true], [1, false]), NOW)).toBe(false);
  });

  it('forgets a question that used to be missed and is now got right', () => {
    const turnedAround = answers([60, false], [50, false], [45, false], [40, false], [25, true], [20, true], [15, true], [10, true], [3, true]);
    expect(shakyLately(turnedAround, NOW)).toBe(false);
  });

  it('catches a question slipping this month', () => {
    expect(shakyLately(answers([25, true], [20, true], [10, false], [5, false], [2, true]), NOW)).toBe(true);
  });
});

describe('the review pulls forward what is shaky this month', () => {
  const fact = (recentAnswers: RecentAnswer[], attemptsTotal: number, attemptsCorrect: number): FactMastery => ({
    userId: 'u', structureId: 'pectoralis-minor', promptKind: 'nerve', attemptsTotal, attemptsCorrect, streak: 2, missStreak: 0,
    lastCorrect: true, lastAttemptAt: daysAgo(1), typed: false, dueAt: new Date(NOW.getTime() + 2 * 86_400_000).toISOString(),
    intervalDays: 4, recentAnswers,
  });
  const eligible = new Set(['pectoralis-minor']);

  it('leaves alone a type with a poor all-time record but a good month', () => {
    const { forward } = buildReviewQueue([], [fact(answers([12, true], [10, true], [9, true], [5, true], [1, true]), 12, 5)], eligible, NOW);
    expect(forward).toEqual([]);
  });

  it('brings forward a type missed often this month', () => {
    const { forward } = buildReviewQueue([], [fact(answers([12, true], [10, false], [9, false], [5, true], [1, true]), 12, 10)], eligible, NOW);
    expect(forward).toHaveLength(1);
  });
});
