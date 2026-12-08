import type { Confidence } from '../types/attempt';
import type { MasteryLevel } from './masteryLevel';

/**
 * How far out a question type may be scheduled, by its level and the rating
 * (owner, 4 Dec 2026: "pec minor was due for me today and i got it right and
 * already have it mastered, but its due in 7 days. however the nerve supply
 * i am a novice but its due in 26 days").
 *
 * The interval used to come from the confidence rating alone. A fact still
 * answered from options (Novice) and rated Easy twice went 10 days, then 30,
 * so the student met it twice a month and could never put together the three
 * right answers in a row that move it on. A mastered name that had been
 * missed a few times on its way up carried a low ease factor, and its lapses,
 * for good, so it kept coming back weekly however well it was known.
 *
 * Now the level sets the bounds and the rating still decides within them, so
 * Hard, Medium and Easy each send a question back on a different day at every
 * level ("the confidence isnt correlating with the day in which they return",
 * same day): Hard is always tomorrow, Medium never further than its level's
 * Medium bound, Easy never further than its Easy bound.
 */
export const LEVEL_MAX_INTERVAL_DAYS: Record<MasteryLevel, { medium: number; easy: number }> = {
  beginner: { medium: 2, easy: 4 },
  novice: { medium: 2, easy: 4 },
  intermediate: { medium: 5, easy: 10 },
  advanced: { medium: 10, easy: 20 },
  master: { medium: 30, easy: 30 },
};

/** The furthest a type at this level can be due, whatever was pressed: what an old row is read against. */
export function levelMaxDays(level: MasteryLevel): number {
  return LEVEL_MAX_INTERVAL_DAYS[level].easy;
}

/**
 * A mastered type answered right goes at least this far out, past its old
 * misses (a low ease factor, the weekly cap on a "leech"). Hard on a right
 * answer still brings it back tomorrow: that is the student saying it was a
 * guess, and theirs to say.
 */
export const MASTER_MIN_INTERVAL_DAYS = { medium: 14, easy: 21 } as const;

/** The interval after an answer, kept within what the type's level (after that answer) and the rating allow. */
export function fitIntervalToLevel(
  intervalDays: number,
  level: MasteryLevel,
  correct: boolean,
  confidence: Confidence,
): number {
  if (confidence === 'hard') return intervalDays;
  let days = Math.min(intervalDays, LEVEL_MAX_INTERVAL_DAYS[level][confidence]);
  if (level === 'master' && correct) days = Math.max(days, MASTER_MIN_INTERVAL_DAYS[confidence]);
  return days;
}
