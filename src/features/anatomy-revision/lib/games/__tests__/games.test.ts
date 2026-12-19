import { describe, it, expect, beforeEach } from 'vitest';
import { ALL_IMAGES, ALL_STRUCTURES } from '../../../data/seed';
import { AREAS } from '../../../types/region';
import { areasOf } from '../../../types/structure';
import { createRng } from '../../rng';
import { between, gameSessionSummary, shouldRecord } from '../recordAnswer';
import { computeStreakFromDayKeys, toDayKey } from '../../streak';
import { buildPatellaPrompts, matchPatellaAnswer } from '../patella';
import { buildClueRounds } from '../clues';
import { buildGameQuestions, correctChoiceIndexes } from '../questions';
import { botAccuracy, botAnswer, makeBots, speedShare } from '../bots';
import { LEVEL_ORDER } from '../rules';
import { GAME_ORDER, RELEASED, canPlay, guestGame } from '../catalog';
import { defaultSettings, hasSeenHowTo, loadReviewsMode, loadSettings, markHowToSeen, ruleValue, saveReviewsMode, saveSettings } from '../rules';

describe('game answers and reviews (owner, 18 Dec 2026)', () => {
  it('records right answers unless reviews are off', () => {
    expect(shouldRecord('both', true, false)).toBe(true);
    expect(shouldRecord('back', true, true)).toBe(true);
    expect(shouldRecord('off', true, false)).toBe(false);
  });

  it('records wrong answers only when both ways are on and the game is not a fast one', () => {
    expect(shouldRecord('both', false, false)).toBe(true);
    expect(shouldRecord('both', false, true)).toBe(false);
    expect(shouldRecord('back', false, false)).toBe(false);
    expect(shouldRecord('off', false, false)).toBe(false);
  });

  it('a right answer pushes the question back halfway between Medium and Easy', () => {
    const now = new Date(2026, 11, 18, 10);
    const r = between<{ intervalDays?: number; dueAt?: string }>({ intervalDays: 4 }, { intervalDays: 10 }, now);
    expect(r.intervalDays).toBe(7);
    expect(r.dueAt).toBe(new Date(2026, 11, 25).toISOString());
  });

  it('never schedules less than a day away', () => {
    expect(between({ intervalDays: 0 }, { intervalDays: 1 }, new Date()).intervalDays).toBe(1);
  });
});

describe('Pass the Patella prompts', () => {
  it('every prompt has at least one answer per player, and at least two', () => {
    for (const players of [2, 4, 8]) {
      const prompts = buildPatellaPrompts(ALL_STRUCTURES, AREAS, players);
      expect(prompts.length).toBeGreaterThan(0);
      for (const p of prompts) expect(p.answers.length).toBeGreaterThanOrEqual(Math.max(2, players));
    }
  });

  it('more players leaves fewer prompts', () => {
    expect(buildPatellaPrompts(ALL_STRUCTURES, AREAS, 8).length).toBeLessThan(buildPatellaPrompts(ALL_STRUCTURES, AREAS, 2).length);
  });

  it('accepts close spellings, and an exact name beats a near neighbour', () => {
    const prompt = buildPatellaPrompts(ALL_STRUCTURES, AREAS, 2).find((p) => p.answers.some((a) => a.name.toLowerCase() === 'gracilis'));
    expect(prompt).toBeDefined();
    expect(matchPatellaAnswer('gracillis', prompt!.answers)?.name.toLowerCase()).toBe('gracilis');
    expect(matchPatellaAnswer('Gracilis', prompt!.answers)?.name.toLowerCase()).toBe('gracilis');
    expect(matchPatellaAnswer('', prompt!.answers)).toBeNull();
    expect(matchPatellaAnswer('deltoid', prompt!.answers)).toBeNull();
  });
});

describe('Clue Ladder rounds', () => {
  it('gives four clues per muscle in the chosen order', () => {
    const rounds = buildClueRounds(ALL_STRUCTURES, AREAS, 5, 'oina', createRng(3));
    expect(rounds).toHaveLength(5);
    for (const r of rounds) expect(r.clues.map((c) => c.kind)).toEqual(['origin', 'insertion', 'nerve', 'action']);
    const aino = buildClueRounds(ALL_STRUCTURES, AREAS, 3, 'aino', createRng(3));
    expect(aino[0].clues[0].kind).toBe('action');
  });

  it('keeps to the chosen level', () => {
    const rounds = buildClueRounds(ALL_STRUCTURES, AREAS, 8, 'random', createRng(5), 'hard');
    expect(rounds.every((r) => r.difficulty === 'hard')).toBe(true);
  });
});

describe('game questions', () => {
  const content = { structures: ALL_STRUCTURES, images: ALL_IMAGES, sources: undefined };

  it('draws choice questions, one per structure, from entitled areas only', () => {
    const area = AREAS[0];
    const qs = buildGameQuestions(content, [area], { areas: [], categories: [] }, 'choice', 10, 7);
    expect(qs.length).toBeGreaterThan(0);
    expect(new Set(qs.map((q) => q.structureId)).size).toBe(qs.length);
    for (const q of qs) {
      expect(['mcq', 'oina']).toContain(q.type);
      expect(correctChoiceIndexes(q).length).toBeGreaterThan(0);
      const s = ALL_STRUCTURES.find((x) => x.id === q.structureId)!;
      expect(areasOf(s)).toContain(area);
    }
  });

  it('draws tap questions for Tap Rush', () => {
    const qs = buildGameQuestions(content, AREAS, { areas: [], categories: [] }, 'locate', 6, 11);
    expect(qs.length).toBeGreaterThan(0);
    expect(qs.every((q) => q.type === 'locate')).toBe(true);
  });
});

describe('bots', () => {
  it('step up like a darts bot: 10% more often right and 5% of the timer quicker each level', () => {
    LEVEL_ORDER.forEach((level, i) => {
      expect(botAccuracy(level)).toBeCloseTo(0.5 + 0.1 * i);
      expect(speedShare(level)).toBeCloseTo(0.7 - 0.05 * i);
    });
  });

  it('Mixed spreads the bots from Beginner to Master', () => {
    const levels = makeBots(5, 'mixed', createRng(2)).map((b) => b.level).sort();
    expect(levels).toEqual([...LEVEL_ORDER].sort());
  });

  it('get better with level and worse on hard questions', () => {
    expect(botAccuracy('master')).toBeGreaterThan(botAccuracy('intermediate'));
    expect(botAccuracy('intermediate')).toBeGreaterThan(botAccuracy('novice'));
    expect(botAccuracy('master', 'hard')).toBeLessThan(botAccuracy('master', 'easy'));
  });

  it('answer inside the time allowed and are always named as bots', () => {
    const rng = createRng(1);
    for (let i = 0; i < 50; i++) {
      const a = botAnswer('novice', 'medium', 10000, rng);
      expect(a.ms).toBeGreaterThan(0);
      expect(a.ms).toBeLessThan(10000);
    }
    expect(makeBots(4, 'master', rng).every((b) => / bot · Master$/.test(b.name))).toBe(true);
  });
});

describe('release switch and settings', () => {
  beforeEach(() => localStorage.clear());

  it('an unreleased game is admin-only', () => {
    for (const id of GAME_ORDER) {
      expect(canPlay(id, true)).toBe(true);
      expect(canPlay(id, false)).toBe(RELEASED.has(id));
    }
  });

  it('falls back to the default when a saved rule is no longer offered', () => {
    const s = defaultSettings('sprint');
    expect(ruleValue({ ...s, rules: { ...s.rules, lane: 999 } }, 'sprint', 'lane')).toBe(ruleValue(s, 'sprint', 'lane'));
  });

  it('saves settings, the reviews setting and the how-to per account', () => {
    const s = { ...defaultSettings('lives'), bots: 1, botLevel: 'master' as const };
    saveSettings('u1', 'lives', s);
    expect(loadSettings('u1', 'lives').botLevel).toBe('master');
    expect(loadSettings('u2', 'lives').botLevel).toBe('intermediate');
    expect(loadReviewsMode('u1')).toBe('both');
    saveReviewsMode('u1', 'back');
    expect(loadReviewsMode('u1')).toBe('back');
    expect(hasSeenHowTo('u1', 'tap')).toBe(false);
    markHowToSeen('u1', 'tap');
    expect(hasSeenHowTo('u1', 'tap')).toBe(true);
  });
});

describe('guest game', () => {
  it('is the newest released game, or none before any release', () => {
    const out = GAME_ORDER.filter((id) => RELEASED.has(id));
    expect(guestGame()).toBe(out.length ? out[out.length - 1] : null);
  });
});

describe('games and the streak (owner, 19 Dec 2026)', () => {
  it('a finished game is filed as a session on the day it started', () => {
    const now = new Date(2026, 11, 19, 14);
    const s = gameSessionSummary('game-sprint-x', 'u', now.toISOString(), 8, 6, now);
    expect(s.totalQuestions).toBe(8);
    expect(computeStreakFromDayKeys(new Set([toDayKey(s.startedAt)]), now)).toBe(1);
  });
});
