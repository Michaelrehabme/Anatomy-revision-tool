import { describe, expect, it } from 'vitest';
import { BOT_LEVELS, PIECES, botAccuracy, botAnswer, makePlayers } from '../bots';
import { createRng } from '../../lib/rng';

describe('bots', () => {
  it('accuracy rises with level, drops for harder kinds and stays in bounds', () => {
    for (const kind of ['choice', 'tap', 'typed'] as const) {
      const acc = BOT_LEVELS.map((l) => botAccuracy(l, kind));
      expect([...acc].sort((a, b) => a - b)).toEqual(acc);
      acc.forEach((a) => {
        expect(a).toBeGreaterThanOrEqual(0.15);
        expect(a).toBeLessThanOrEqual(0.97);
      });
    }
    expect(botAccuracy('master', 'typed')).toBeLessThan(botAccuracy('master', 'choice'));
    expect(botAccuracy('novice', 'choice', 0.1)).toBeLessThan(botAccuracy('novice', 'choice'));
    expect(botAccuracy('master', 'choice', 1)).toBeLessThanOrEqual(0.97);
  });

  it('answers within the time allowed', () => {
    const rng = createRng(3);
    for (let i = 0; i < 200; i++) {
      const { seconds } = botAnswer(BOT_LEVELS[i % 4], 'choice', 15, rng);
      expect(seconds).toBeGreaterThan(0);
      expect(seconds).toBeLessThan(15);
    }
  });

  it('makes you plus labelled bots with unique names and pieces', () => {
    const players = makePlayers(9, 'advanced');
    expect(players).toHaveLength(10);
    expect(players[0]).toMatchObject({ id: 'you', you: true, name: 'You' });
    const bots = players.slice(1);
    bots.forEach((b) => expect(b.name).toMatch(/^Bot · Advanced \d$/));
    expect(new Set(players.map((p) => p.name)).size).toBe(10);
    expect(new Set(players.map((p) => p.piece)).size).toBe(Math.min(10, PIECES.length));
    expect(makePlayers(1, 'novice')[1].name).toBe('Bot · Novice');
    expect(makePlayers(0, 'novice')).toHaveLength(1);
  });
});
