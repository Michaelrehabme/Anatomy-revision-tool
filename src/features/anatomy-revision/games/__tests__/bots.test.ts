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
      const { seconds } = botAnswer(BOT_LEVELS[i % 5], 'choice', 15, rng);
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

describe('darts-style levels', () => {
  it('steps 10% more accurate and 5% quicker each level', async () => {
    const { BOT_PROFILE, BOT_LEVELS } = await import('../bots');
    const acc = BOT_LEVELS.map((l) => Math.round(BOT_PROFILE[l].accuracy * 100));
    const time = BOT_LEVELS.map((l) => Math.round(BOT_PROFILE[l].time * 100));
    expect(acc).toEqual([50, 60, 70, 80, 90]);
    expect(time).toEqual([70, 65, 60, 55, 50]);
  });
  it('spreads Mixed bots from Beginner to Master and names them', async () => {
    const { botLevels, makePlayers } = await import('../bots');
    expect(botLevels(5, 'mixed')).toEqual(['beginner', 'novice', 'intermediate', 'advanced', 'master']);
    expect(botLevels(2, 'mixed')).toEqual(['beginner', 'master']);
    expect(makePlayers(2, 'mixed').map((p) => p.name)).toEqual(['You', 'Bot · Beginner', 'Bot · Master']);
    expect(makePlayers(2, 'novice').map((p) => p.name)).toEqual(['You', 'Bot · Novice 1', 'Bot · Novice 2']);
  });
});
