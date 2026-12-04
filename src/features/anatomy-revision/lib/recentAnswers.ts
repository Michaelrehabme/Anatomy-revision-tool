import type { RecentAnswer } from '../types/attempt';

/**
 * How a question type has gone LATELY (owner, 4 Dec 2026): "80% accuracy
 * overall is [not] a good measure - in the past month would be more realistic
 * as it would target what the individual is currently struggling with".
 *
 * All-time accuracy kept a question the student used to get wrong a lot, and
 * now gets right, marked as shaky for good; it also hid a question that was
 * known once and is slipping now. Each row keeps its own answers from the
 * last month, and that is what "shaky" is judged on.
 */
export const RECENT_WINDOW_DAYS = 30;
/** Kept per row at most, newest last; plenty for a month of reviews and small enough to store on every row. */
export const RECENT_MAX_ANSWERS = 20;
/** Answers in the window before accuracy is judged at all: one miss out of one is not a pattern. */
export const RECENT_MIN_ANSWERS = 3;
/** Below this share right in the window, the type is shaky and may be pulled forward. */
export const WEAK_ACCURACY = 0.8;

const DAY_MS = 24 * 60 * 60 * 1000;

function inWindow(answers: readonly RecentAnswer[] | undefined, now: Date): RecentAnswer[] {
  const from = now.getTime() - RECENT_WINDOW_DAYS * DAY_MS;
  return (answers ?? []).filter((a) => Date.parse(a.at) >= from);
}

/** The row's recent answers after one more, dropping any older than the window. */
export function withRecentAnswer(answers: readonly RecentAnswer[] | undefined, correct: boolean, now: Date): RecentAnswer[] {
  return [...inWindow(answers, now), { at: now.toISOString(), correct }].slice(-RECENT_MAX_ANSWERS);
}

/** Share right over the last month, or null with too few answers in it to say. */
export function recentShareRight(answers: readonly RecentAnswer[] | undefined, now: Date): number | null {
  const recent = inWindow(answers, now);
  if (recent.length < RECENT_MIN_ANSWERS) return null;
  return recent.filter((a) => a.correct).length / recent.length;
}

/**
 * Whether the type has been shaky over the last month. A row from before
 * this was kept (4 Dec 2026) has no answers listed and is judged on its last
 * answer alone until it gathers some.
 */
export function shakyLately(answers: readonly RecentAnswer[] | undefined, now: Date): boolean {
  const share = recentShareRight(answers, now);
  return share !== null && share < WEAK_ACCURACY;
}
