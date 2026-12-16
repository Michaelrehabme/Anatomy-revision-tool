import { describe, it, expect } from 'vitest';
import { isTapAttempt, rebuildTapRows, tapRowsFromAttempts } from '../tapBackfill';
import { createMemoryRepository } from '../../data/memoryRepository';
import type { UserAttempt } from '../../types/attempt';

const DAY = 86_400_000;
const start = new Date('2026-11-01T10:00:00.000Z').getTime();
let n = 0;
function attempt(o: Partial<UserAttempt>): UserAttempt {
  n += 1;
  return {
    id: `a${n}`,
    userId: 'u1',
    questionId: `q${n}`,
    structureId: 'greater-tubercle',
    questionType: 'locate',
    promptKind: 'identify',
    correct: true,
    confidence: 'easy',
    timestamp: new Date(start).toISOString(),
    ...o,
  } as UserAttempt;
}
const at = (days: number) => new Date(start + days * DAY).toISOString();

describe('tap progress from taps already answered (owner, 15 Dec 2026)', () => {
  it('counts taps, and taps answered in words, but not names, facts or ungraded cards', () => {
    expect(isTapAttempt(attempt({}))).toBe(true);
    expect(isTapAttempt(attempt({ questionType: 'mcq', promptKind: 'described-region' }))).toBe(true);
    expect(isTapAttempt(attempt({ questionType: 'mcq', promptKind: 'identify' }))).toBe(false);
    expect(isTapAttempt(attempt({ questionType: 'oina', promptKind: 'origin' }))).toBe(false);
    expect(isTapAttempt(attempt({ graded: false }))).toBe(false);
  });

  it('replays a structure’s taps in the order and on the days they were answered', () => {
    // Given newest first, as the repository returns them.
    const rows = tapRowsFromAttempts(
      'u1',
      [attempt({ timestamp: at(30) }), attempt({ timestamp: at(10) }), attempt({ timestamp: at(0) })],
      new Set(),
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ promptKind: 'locate', attemptsTotal: 3, attemptsCorrect: 3, streak: 3, lastAttemptAt: at(30) });
    // Three right in a row is Master: a month out, from the last tap's day.
    expect(rows[0].intervalDays).toBe(30);
  });

  it('a miss in the history restarts the run, as it would have at the time', () => {
    const [row] = tapRowsFromAttempts(
      'u1',
      [attempt({ timestamp: at(0) }), attempt({ timestamp: at(4), correct: false }), attempt({ timestamp: at(5) })],
      new Set(),
    );
    expect(row).toMatchObject({ attemptsTotal: 3, attemptsCorrect: 2, streak: 1 });
  });

  it('leaves a structure that already has a tap row alone', () => {
    expect(tapRowsFromAttempts('u1', [attempt({})], new Set(['greater-tubercle']))).toEqual([]);
  });

  it('writes the rows once per device, and changes nothing when run again', async () => {
    const repository = createMemoryRepository();
    const store = new Map<string, string>();
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
    for (const a of [attempt({ timestamp: at(0), structureId: 'acromion' }), attempt({ timestamp: at(3), structureId: 'acromion' })]) {
      await repository.recordAttempt(a);
    }
    expect(await rebuildTapRows(repository, 'u1', storage)).toBeGreaterThan(0);
    const after = await repository.listFactMastery('u1');
    expect(after.find((f) => f.structureId === 'acromion')).toMatchObject({ promptKind: 'locate', attemptsTotal: 2 });
    expect(await rebuildTapRows(repository, 'u1', storage)).toBe(0);
    expect(await rebuildTapRows(repository, 'u1')).toBe(0); // another device: rows exist, nothing to add
    expect(await repository.listFactMastery('u1')).toEqual(after);
  });
});
