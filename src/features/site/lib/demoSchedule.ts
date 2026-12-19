import { updateMasteryAfterAttempt } from '../../anatomy-revision/lib/mastery';
import { updateFactMasteryAfterAttempt } from '../../anatomy-revision/lib/factMastery';
import { rungFor, type Rung } from '../../anatomy-revision/lib/ladder';
import type { StructureMastery, Confidence } from '../../anatomy-revision/types/attempt';

/**
 * The days the home page's question demo shows on its confidence buttons,
 * worked out by the app's own scheduler (lib/mastery.ts, lib/factMastery.ts,
 * bounded by lib/levelInterval.ts) rather than typed in, so a change to the
 * scheduling changes the demo with it.
 *
 * A ladder step is shown at its own rung: the demo climbs a fresh row there
 * the way a student would (right answers rated Medium, each on the day it
 * falls due) and then asks what each rating would give the next answer.
 * Every other step is a visitor's first answer, which is what /try shows.
 */

const START = new Date('2026-01-05T09:00:00.000Z');

function rowAtRung(target: Rung): { row: StructureMastery | undefined; now: Date } {
  let row: StructureMastery | undefined;
  let now = START;
  for (let i = 0; i < 40 && (row === undefined ? target !== 'flashcard' : rungFor(row) !== target); i++) {
    const askedRung = rungFor(row);
    row = updateMasteryAfterAttempt(row, { structureId: 'demo', userId: 'demo', correct: true, confidence: 'medium', askedRung }, now);
    now = new Date(now.getTime() + Math.max(1, row.intervalDays ?? 1) * 86_400_000);
  }
  return { row, now };
}

export type DemoSchedule = { kind: 'naming'; rung: Rung | null } | { kind: 'fact' };

/** Days until the question comes back, for this rating. */
export function demoDays(schedule: DemoSchedule, correct: boolean, confidence: Confidence): number {
  if (schedule.kind === 'fact') {
    return updateFactMasteryAfterAttempt(undefined, {
      userId: 'demo',
      structureId: 'demo',
      promptKind: 'nerve',
      correct,
      confidence,
      askedStage: 'select',
      now: START,
    }).intervalDays!;
  }
  const { row, now } = schedule.rung ? rowAtRung(schedule.rung) : { row: undefined, now: START };
  return updateMasteryAfterAttempt(
    row,
    { structureId: 'demo', userId: 'demo', correct, confidence, askedRung: schedule.rung },
    now,
  ).intervalDays!;
}
