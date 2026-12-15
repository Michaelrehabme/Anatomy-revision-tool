import type { FactMastery, StructureMastery } from '../types/attempt';
import { factDueAt, factIntervalDays } from './factMastery';
import { namingDueAt } from './mastery';
import { shakyLately } from './recentAnswers';
import type { SkillKind } from './masteryLevel';
import { areasOf, type AnatomyStructure } from '../types/structure';
import type { Area } from '../types/region';
import { calendarDaysUntil, endOfLocalToday } from './dueDay';
import { BLOOD_FACT_KINDS, BLOOD_SUPPLY_SCORED } from '../types/question';

/** One question type of one structure, waiting in the daily review. */
export interface ReviewItem {
  structureId: string;
  kind: SkillKind;
  dueAt: string;
  /** Due now, as opposed to pulled forward because it is weak. */
  due: boolean;
}

/**
 * What makes a not-yet-due question type worth pulling forward: it is on the
 * shortest interval — it was missed, or rated Hard, last time — or its recent
 * answers are shaky. Until 17 Nov 2026 this was 4 days, so a question answered
 * RIGHT and rated Medium (which earns 4 days) counted as weak and was pulled
 * straight back into the next session: "tap to locate questions recur a lot
 * even when I get them right" (owner). A type answered right and rated Easy has earned a
 * long interval and is left alone until it is due (owner, 2 Oct 2026: "if I'm
 * consistently getting the identify question for the deltoid right and finding
 * it easy I shouldn't see that question for another 10 days").
 *
 * Shaky means the LAST MONTH (owner, 4 Dec 2026: "80% accuracy overall is
 * [not] a good measure - in the past month would be more realistic"). It was
 * all-time accuracy under 80%, so a question the student used to miss a lot
 * and now gets right was pulled forward whenever a review ran short, however
 * it was rated. Now it is fewer than 4 right of its last 5 answers within
 * the last 30 days (lib/recentAnswers.ts).
 */
export const WEAK_INTERVAL_DAYS = 1;

/**
 * Fact kinds the daily review never asks, so never counted as due (owner, 28
 * Oct 2026: "why aren't my due structures going down?"). A row of one of
 * these fell due and stayed due: the session skips a due type it has no
 * question for, and since Today counts a structure with ANY type due, one
 * such row held a muscle in the count for good, however often it was revised.
 *
 *   blood supply      unscored since 12 Oct (types/question.ts
 *                     BLOOD_SUPPLY_SCORED), but older answers left rows
 *   described-region  never generated: a locate answered in words, and since
 *                     5 Oct credited to the naming row (lib/answerRoute.ts)
 *   attachment,       fill-blank and multi-select only, neither of which is in
 *   articulation,     the daily mix (lib/dailySession.ts DEFAULT_TYPES); a
 *   joint-movement    custom session still asks and schedules them
 *   group-membership  no generator builds it
 *
 * The rows themselves are kept — they are the student's history, and come
 * back into the count the day their kind is asked again.
 */
const NOT_REVIEWED: ReadonlySet<SkillKind> = new Set<SkillKind>([
  ...(BLOOD_SUPPLY_SCORED ? [] : [...BLOOD_FACT_KINDS, 'blood-supply-rating' as const]),
  'described-region',
  'attachment',
  'articulation',
  'joint-movement',
  'group-membership',
]);

/** Whether the daily review can ask this kind, and so whether its rows count as due. */
export function isReviewedKind(kind: SkillKind): boolean {
  return !NOT_REVIEWED.has(kind);
}

/**
 * The daily review queue, per question type (owner, 2 Oct 2026).
 *
 *   due      every type whose own date has come, most overdue first
 *   forward  when those run out the queue moves forward — the next-soonest
 *            types, but only weak ones
 *
 * The old queue was per structure and pulled EVERY scheduled structure
 * forward, so a student with a dozen muscles met reviewed all of them every
 * day, however well they knew them.
 */
export function buildReviewQueue(
  mastery: readonly StructureMastery[],
  facts: readonly FactMastery[],
  eligible: ReadonlySet<string>,
  now: Date = new Date(),
): { due: ReviewItem[]; forward: ReviewItem[] } {
  // Due by the student's day, not to the minute (lib/dueDay.ts).
  const nowIso = endOfLocalToday(now);
  const items: (ReviewItem & { weak: boolean })[] = [];

  for (const m of mastery) {
    const dueAt = namingDueAt(m);
    if (!eligible.has(m.structureId) || !dueAt || m.attemptsTotal === 0) continue;
    items.push({
      structureId: m.structureId,
      kind: 'identify',
      dueAt,
      due: dueAt <= nowIso,
      weak: (m.intervalDays ?? 1) <= WEAK_INTERVAL_DAYS || shakyLately(m.recentAnswers, now),
    });
  }
  // Taps were scheduled on the naming row until 14 Dec 2026 (lib/factMastery.ts
  // skillOf). A structure met before then has no tap row yet, so its taps are
  // read as due with its name — where they always were — until the first tap
  // answered gives them their own date. A structure with no tap question has
  // nothing for the item to ask; the session passes it over, and since its
  // name is due on the same day it adds nothing to any count.
  const hasTapRow = new Set(facts.filter((f) => f.promptKind === 'locate').map((f) => f.structureId));
  for (const item of [...items]) {
    if (hasTapRow.has(item.structureId)) continue;
    items.push({ ...item, kind: 'locate' });
  }

  for (const f of facts) {
    if (!eligible.has(f.structureId) || f.attemptsTotal === 0 || !isReviewedKind(f.promptKind)) continue;
    const dueAt = factDueAt(f);
    items.push({
      structureId: f.structureId,
      kind: f.promptKind,
      dueAt,
      due: dueAt <= nowIso,
      weak: factIntervalDays(f) <= WEAK_INTERVAL_DAYS || shakyLately(f.recentAnswers, now),
    });
  }

  const byDate = (a: ReviewItem, b: ReviewItem) => a.dueAt.localeCompare(b.dueAt);
  const strip = (i: ReviewItem & { weak: boolean }): ReviewItem => ({ structureId: i.structureId, kind: i.kind, dueAt: i.dueAt, due: i.due });
  return {
    due: items.filter((i) => i.due).sort(byDate).map(strip),
    forward: items.filter((i) => !i.due && i.weak).sort(byDate).map(strip),
  };
}

/**
 * The same queue reordered for a "New set" review (owner, 3 Oct 2026).
 *
 * The queue above is oldest-first, and one structure's types all fall due
 * together — name, origin, insertion, nerve — so with a backlog a review
 * stays on the same dozen structures for days, a couple of types at a time.
 * That is the right thing for finishing a structure off ("Keep going") and
 * the wrong thing for a student who wants to move on. Here the structures
 * answered longest ago come first, so anything asked today goes to the back;
 * asked with one question per structure, each review reaches different ones.
 * Still only what is due or weak — the order changes, not what qualifies.
 */
export function spreadReviewItems(
  items: readonly ReviewItem[],
  mastery: readonly StructureMastery[],
  facts: readonly FactMastery[],
): ReviewItem[] {
  const lastAsked = new Map<string, string>();
  for (const row of [...mastery, ...facts]) {
    if (row.attemptsTotal === 0) continue;
    if (row.lastAttemptAt > (lastAsked.get(row.structureId) ?? '')) lastAsked.set(row.structureId, row.lastAttemptAt);
  }
  const at = (i: ReviewItem) => lastAsked.get(i.structureId) ?? '';
  // Due before pulled-forward, as in the queue itself; the sort is stable, so
  // within a structure the most overdue type is still the one asked.
  return [...items].sort((a, b) => Number(b.due) - Number(a.due) || at(a).localeCompare(at(b)));
}

/**
 * When each structure is next due: the earliest date among its question types,
 * by the same rows the queue above counts — so a list ordered by this agrees
 * with Today's "N due". A structure never answered has no entry.
 */
export function soonestDueByStructure(
  mastery: Iterable<StructureMastery>,
  facts: Iterable<FactMastery>,
): Map<string, string> {
  const soonest = new Map<string, string>();
  const note = (structureId: string, dueAt: string) => {
    const current = soonest.get(structureId);
    if (!current || dueAt < current) soonest.set(structureId, dueAt);
  };
  for (const m of mastery) {
    const dueAt = namingDueAt(m);
    if (dueAt && m.attemptsTotal > 0) note(m.structureId, dueAt);
  }
  for (const f of facts) {
    if (f.attemptsTotal > 0 && isReviewedKind(f.promptKind)) note(f.structureId, factDueAt(f));
  }
  return soonest;
}

/** "today", "tomorrow", "in 3 days". Overdue reads as today: it is due now. */
export function relativeDue(dueAt: string, now: Date): string {
  const days = calendarDaysUntil(dueAt, now);
  if (days <= 0) return 'today';
  if (days === 1) return 'tomorrow';
  return `in ${days} days`;
}

/** The queue cut to one area, for a review of that area alone. Order is kept. */
export function reviewItemsInArea(
  items: readonly ReviewItem[],
  area: Area,
  structuresById: ReadonlyMap<string, AnatomyStructure>,
): ReviewItem[] {
  return items.filter((i) => {
    const structure = structuresById.get(i.structureId);
    return !!structure && areasOf(structure).includes(area);
  });
}

/**
 * The structures with something due — THE count of "due" everywhere a student
 * reads one (owner, 27 Oct 2026). Today used to count due question types, so a
 * muscle with its name and its origin both due counted twice, and Today said
 * 18 where the Atlas, counting structures, said 15. One structure, one count.
 */
export function dueStructureIds(items: readonly ReviewItem[]): Set<string> {
  return new Set(items.filter((i) => i.due).map((i) => i.structureId));
}
