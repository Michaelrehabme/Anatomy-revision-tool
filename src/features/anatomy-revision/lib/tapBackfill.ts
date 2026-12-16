import type { FactMastery, UserAttempt } from '../types/attempt';
import type { AnatomyRepository } from '../data/repository';
import { DESCRIBED_REGION_COUNTS_AS_LOCATE } from './answerRoute';
import { updateFactMasteryAfterAttempt } from './factMastery';

/**
 * TAP PROGRESS FROM THE TAPS ALREADY ANSWERED (owner, 15 Dec 2026: "can we get
 * this to sync with users current results").
 *
 * Taps got their own row on 14 Dec 2026 (lib/factMastery.ts skillOf). Before
 * that a tap answer moved only the naming row, so nobody has a tap row for
 * anything they tapped earlier. Every answer is still stored as an attempt,
 * though, so the row can be rebuilt by replaying a structure's taps in the
 * order they were answered, each on the day it was answered — exactly the row
 * the student would have if taps had always had their own. A student who got
 * the greater tubercle right three times running in November is at Master on
 * it today, not starting again at Novice.
 *
 * Only a structure with NO tap row is rebuilt. One that has a row has been
 * tapped since the change, and that row already carries the newer answers.
 */

/** Whether a stored attempt was a tap — or a tap answered in words, which is credited as one (lib/answerRoute.ts). */
export function isTapAttempt(a: UserAttempt): boolean {
  if (a.graded === false) return false;
  if (a.questionType === 'locate') return true;
  return DESCRIBED_REGION_COUNTS_AS_LOCATE && a.promptKind === 'described-region';
}

/** The tap rows a student's past attempts add up to, for the structures listed as having none. */
export function tapRowsFromAttempts(
  userId: string,
  attempts: readonly UserAttempt[],
  hasRow: ReadonlySet<string>,
): FactMastery[] {
  const taps = attempts
    .filter((a) => isTapAttempt(a) && !hasRow.has(a.structureId))
    .sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  const rows = new Map<string, FactMastery>();
  for (const a of taps) {
    rows.set(
      a.structureId,
      updateFactMasteryAfterAttempt(rows.get(a.structureId), {
        userId,
        structureId: a.structureId,
        promptKind: 'locate',
        correct: a.correct,
        confidence: a.confidence,
        now: new Date(a.timestamp),
      }),
    );
  }
  return [...rows.values()];
}

const doneKey = (userId: string) => `locusmsk.tapRowsRebuilt.v1.${userId}`;

/**
 * Rebuilds the student's missing tap rows, once per account on each device.
 * Safe to run again (another device, a cleared browser): structures that
 * already have a row are left alone, so it costs a read and changes nothing.
 * Until it has run, taps without a row are due with their name
 * (lib/reviewQueue.ts), so nothing is lost while it is pending or if it fails.
 */
export async function rebuildTapRows(
  repository: Pick<AnatomyRepository, 'listAttempts' | 'listFactMastery' | 'upsertFactMastery'>,
  userId: string,
  storage: Pick<Storage, 'getItem' | 'setItem'> | undefined = typeof localStorage === 'undefined' ? undefined : localStorage,
): Promise<number> {
  if (storage?.getItem(doneKey(userId))) return 0;
  const [attempts, facts] = await Promise.all([repository.listAttempts({ userId }), repository.listFactMastery(userId)]);
  const hasRow = new Set(facts.filter((f) => f.promptKind === 'locate').map((f) => f.structureId));
  const rows = tapRowsFromAttempts(userId, attempts, hasRow);
  for (const row of rows) await repository.upsertFactMastery(row);
  storage?.setItem(doneKey(userId), new Date().toISOString());
  return rows.length;
}
