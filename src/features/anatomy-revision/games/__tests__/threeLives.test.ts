import { describe, expect, it } from 'vitest';
import { MAX_ROUNDS, applyRound, isOver, levelForRound, levelsFor, rankLives, roundsSurvived, type LivesPlayer } from '../threeLives';

const players = (...lives: number[]): LivesPlayer[] => lives.map((l, i) => ({ id: i === 0 ? 'you' : `bot-${i}`, lives: l }));

describe('Three Lives levels', () => {
  it('steps up a level every `step` rounds and stays at the top', () => {
    const all = ['choice', 'tap', 'typed'] as const;
    expect([1, 5, 6, 10, 11, 15, 16, 30].map((r) => levelForRound(r, 5, all).level)).toEqual([
      'novice',
      'novice',
      'intermediate',
      'intermediate',
      'advanced',
      'advanced',
      'master',
      'master',
    ]);
    expect(levelForRound(4, 3, all).level).toBe('intermediate');
  });

  it('skips levels whose question kind is off', () => {
    expect(levelsFor(['choice', 'typed']).map((l) => l.level)).toEqual(['novice', 'advanced', 'master']);
    expect(levelForRound(6, 5, ['choice', 'typed']).level).toBe('advanced');
    expect(levelsFor(['tap']).map((l) => l.level)).toEqual(['intermediate']);
    expect(levelForRound(30, 5, ['tap']).level).toBe('intermediate');
    expect(levelsFor([]).map((l) => l.level)).toEqual(['novice']);
  });
});

describe('Three Lives rounds', () => {
  it('a wrong answer costs one life; the last one puts you out in that round', () => {
    const { players: after, lost } = applyRound(players(2, 1, 3), new Set(['you', 'bot-1']), 4);
    expect(lost).toEqual(['you', 'bot-1']);
    expect(after[0]).toEqual({ id: 'you', lives: 1 });
    expect(after[1]).toEqual({ id: 'bot-1', lives: 0, outRound: 4 });
    expect(after[2]).toEqual({ id: 'bot-2', lives: 3 });
  });

  it('players already out lose nothing more', () => {
    const start: LivesPlayer[] = [{ id: 'you', lives: 2 }, { id: 'bot-1', lives: 0, outRound: 2 }];
    const { players: after, lost } = applyRound(start, new Set(['bot-1']), 5);
    expect(lost).toEqual([]);
    expect(after).toEqual(start);
  });

  it('if everyone left would go out together, nobody loses a life', () => {
    const start = players(1, 1, 1);
    const r = applyRound(start, new Set(['you', 'bot-1', 'bot-2']), 7);
    expect(r.spared).toBe(true);
    expect(r.players).toEqual(start);
  });

  it('everyone wrong but someone with lives to spare: lives are lost as usual', () => {
    const r = applyRound(players(1, 2), new Set(['you', 'bot-1']), 3);
    expect(r.spared).toBe(false);
    expect(r.players[0].outRound).toBe(3);
    expect(r.players[1].lives).toBe(1);
  });

  it('is over when you are out, one is left, or the round cap is hit', () => {
    expect(isOver([{ id: 'you', lives: 0, outRound: 3 }, { id: 'bot-1', lives: 2 }, { id: 'bot-2', lives: 1 }], 'you', 3)).toBe(true);
    expect(isOver([{ id: 'you', lives: 1 }, { id: 'bot-1', lives: 0, outRound: 2 }], 'you', 3)).toBe(true);
    expect(isOver(players(1, 1), 'you', 3)).toBe(false);
    expect(isOver(players(1, 1), 'you', MAX_ROUNDS)).toBe(true);
  });
});

describe('Three Lives ranking', () => {
  it('players still in come first, by lives, then the later out', () => {
    const ranked = rankLives([
      { id: 'you', lives: 0, outRound: 5 },
      { id: 'bot-1', lives: 1 },
      { id: 'bot-2', lives: 0, outRound: 8 },
      { id: 'bot-3', lives: 3 },
      { id: 'bot-4', lives: 0, outRound: 2 },
    ]);
    expect(ranked.map((p) => p.id)).toEqual(['bot-3', 'bot-1', 'bot-2', 'you', 'bot-4']);
  });

  it('ties keep the given order, so you rank ahead of a bot level with you', () => {
    expect(rankLives(players(2, 2)).map((p) => p.id)).toEqual(['you', 'bot-1']);
  });

  it('rounds survived: all played while in, else those before going out', () => {
    expect(roundsSurvived({ id: 'you', lives: 1 }, 12)).toBe(12);
    expect(roundsSurvived({ id: 'you', lives: 0, outRound: 7 }, 12)).toBe(6);
  });
});
