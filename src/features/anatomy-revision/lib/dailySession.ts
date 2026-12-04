import type { AnatomyContent } from '../hooks/useAnatomyContent';
import type { RevisionSetupParams } from '../hooks/useRevisionSession';
import type { FactMastery, StructureMastery } from '../types/attempt';
import type { QuestionType, RevisionQuestion } from '../types/question';
import type { Area } from '../types/region';
import { areasOf, type AnatomyStructure } from '../types/structure';
import { AREAS } from '../types/region';
import { generateRevisionSet } from './questionGenerators/generateSet';
import { buildStarterSet, STARTER_TYPES } from './questionGenerators/starterSet';
import { reviewItemsInArea, type ReviewItem } from './reviewQueue';
import {
  FOCUS_NEW_SHARE,
  hasAnswers,
  newShareFor,
  newStructureBias,
  reviewNewShare,
  sessionCountFor,
  skipsFlashcard,
  starterAreaOrder,
  starterCategories,
  typeWeightsFor,
  type StudyProfile,
  type WeeklyFocus,
} from './studyProfile';

// OINA is in the default mix because attachments are the thing students come back
// to relearn (CR-018); its own learn cards handle teaching, so 'flashcard' stays for
// the whole-muscle identify cards rather than as the teaching step.
export const DEFAULT_TYPES: QuestionType[] = ['flashcard', 'mcq', 'locate', 'identify-typed', 'oina'];

/**
 * Which of Today's buttons was pressed.
 *
 *   continue  works down the queue oldest first, with the student's share of
 *             the questions on new structures (reviewNewShare: 10, 25 or 50%,
 *             25 unless they chose); whichever side runs short, the other
 *             fills it (owner, 17 Nov 2026).
 *   fresh     the same queue spread out: one question a structure, the ones
 *             answered longest ago first (owner, 3 Oct 2026), with the
 *             student's own share new, as continue (owner, 28 Nov 2026: "new
 *             set should match the individual's choice"; it was a flat 50%).
 *             Its new structures come from the regions the student has
 *             touched least; continue's from the ones worked on lately.
 *   focus     this week's focus (owner, 19 Oct 2026): what is due in the focus
 *             area, then more new material from it than the daily review
 *             takes. Nothing outside it — the daily review is still there for
 *             the rest of the body.
 */
export type DailyStyle = 'continue' | 'fresh' | 'focus';

export interface DailySessionInput {
  content: Pick<AnatomyContent, 'structures' | 'images' | 'sources' | 'structuresById'>;
  entitledAreas: readonly Area[];
  /** The areas new material comes from, already narrowed to what may be reached. Undefined = every entitled area. */
  areas: Area[] | undefined;
  /** Today's one-area review (ReviewAreaSelect), if one was picked. */
  only: Area | null;
  firstRun: boolean;
  reviewItems: readonly ReviewItem[];
  spreadItems: readonly ReviewItem[];
  mastery: StructureMastery[];
  facts: FactMastery[];
  learnCardAttempts: number;
  profile: StudyProfile | null;
  /** Required for 'focus'; ignored otherwise. */
  focus?: WeeklyFocus | null;
  style: DailyStyle;
  now?: Date;
  /** Fixed seed, for tests. */
  seed?: number;
}

export interface DailySession {
  questions: RevisionQuestion[];
  params: RevisionSetupParams;
}

/**
 * The session behind each of Today's buttons, the same on desktop and mobile.
 * The questionnaire's answers (lib/studyProfile.ts) lean it — which new
 * structures come first, how long it is, which formats it favours — and
 * change nothing for a student who skipped it.
 */
export function buildDailySession(input: DailySessionInput): DailySession {
  const { content, entitledAreas, profile, now = new Date() } = input;

  // Nothing attempted yet: the guided starter, from the area the student is
  // least sure of, in the kinds they have at least met.
  if (input.firstRun && input.style !== 'focus') {
    const starterAreas = starterAreaOrder(profile, input.areas ?? entitledAreas);
    const starter = buildStarterSet(
      content.structures,
      content.images,
      { areas: starterAreas, categories: starterCategories(profile) },
      content.sources,
    );
    // An area with no muscles falls through to an ordinary session.
    if (starter.length > 0) return { questions: starter, params: { types: STARTER_TYPES, mode: 'practice', areas: input.areas } };
  }

  const focus = input.style === 'focus' ? input.focus ?? null : null;
  const focusArea = focus?.area && entitledAreas.includes(focus.area) ? focus.area : null;
  const scopeArea = focus ? focusArea : input.only;
  const areas = focus
    ? (focusArea ? [focusArea] : input.areas)
    : input.only
      ? input.areas
      : newMaterialAreas(content.structures, input.mastery, input.facts, input.areas, entitledAreas, profile).areas;
  const category = focus?.category;

  const base = input.style === 'fresh' ? input.spreadItems : input.reviewItems;
  const inScope = base.filter((item) => {
    const structure = content.structuresById.get(item.structureId);
    return !!structure && (!category || structure.category === category);
  });
  const reviewItems = scopeArea ? reviewItemsInArea(inScope, scopeArea, content.structuresById) : inScope;

  // What is still to meet in the session's own scope, for pacing to an exam.
  const answered = new Set([
    ...input.mastery.filter((m) => m.attemptsTotal > 0).map((m) => m.structureId),
    ...input.facts.filter((f) => f.attemptsTotal > 0).map((f) => f.structureId),
  ]);
  const scope = areas ?? [...entitledAreas];
  const unseen = content.structures.filter(
    (s) => !answered.has(s.id) && (!category || s.category === category) && areasOf(s).some((a) => scope.includes(a)),
  ).length;
  const count = sessionCountFor(profile);
  const pace = { unseen, count };

  const types = DEFAULT_TYPES;
  const choseStart = !!profile?.newStructures;
  const questions = generateRevisionSet(content.structures, content.images, {
    types,
    mode: 'practice',
    areas,
    ...(category ? { category } : {}),
    entitledAreas,
    // Per question type (lib/reviewQueue.ts): what is due, then weak types
    // pulled forward, then new structures — never something well known and
    // not due. Fewer than asked for when there is not that much worth asking.
    reviewItems,
    ...(input.style === 'fresh' ? { maxPerStructure: 1 } : {}),
    // The same share of new on both buttons, but not the same structures
    // (owner, 28 Nov 2026): Keep going stays near what the student has been
    // working on, New set goes where they have been least.
    ...(input.style === 'continue' ? { newFrom: 'recent' as const } : input.style === 'fresh' ? { newFrom: 'least' as const } : {}),
    newShare:
      input.style === 'focus'
        ? newShareFor(profile, now, FOCUS_NEW_SHARE, pace)
        : newShareFor(profile, now, reviewNewShare(profile), pace),
    count,
    // Without mastery the generator falls back to a uniform shuffle and the
    // scheduler's due/weakness weighting never runs on the daily review.
    mastery: input.mastery,
    now,
    factMastery: input.facts,
    learnCardAttempts: input.learnCardAttempts,
    // Only with answers to go on: passed at all, the bias turns the plain
    // shuffle into a weighted one, and a student who skipped the questions
    // should get exactly the review they always had.
    ...(hasAnswers(profile)
      ? {
          newStructureBias: (s: AnatomyStructure) => newStructureBias(profile, s),
          typeWeights: typeWeightsFor(profile),
        }
      : {}),
    // "Learn first or test first" applies on its own, answers or none.
    ...(hasAnswers(profile) || choseStart ? { skipFlashcard: (s: AnatomyStructure) => skipsFlashcard(profile, s) } : {}),
    seed: input.seed,
  }, content.sources);
  return {
    questions,
    params: {
      types,
      mode: 'practice',
      areas,
      ...(category ? { category } : {}),
      learnCardAttempts: input.learnCardAttempts,
      // So the phone's "Another 20" can build the next one the same way,
      // rather than a plain set that ignores what is due and what is new.
      ...(input.style !== 'focus' ? { daily: { style: input.style, only: input.only } } : {}),
    },
  };
}

/**
 * The areas a review's new structures come from, and the ones it has moved on
 * to (owner, 29 Nov 2026).
 *
 * New material comes from the areas the student is studying (set at sign-up,
 * and by ticking areas for a Custom session). Once those hold too little not
 * yet met for one review's share of new, the next areas along (AREAS order:
 * down the upper limb, the lower limb, then the spine) are added until there
 * is enough. Before this a student who had met everything in their areas got
 * no new questions at all, whatever share they chose, and nothing said why.
 * `movedOnTo` is empty while the student's own areas still have enough; Today
 * names it when it is not.
 */
export function newMaterialAreas(
  structures: readonly AnatomyStructure[],
  mastery: readonly StructureMastery[],
  facts: readonly FactMastery[],
  chosen: Area[] | undefined,
  entitledAreas: readonly Area[],
  profile: StudyProfile | null,
): { areas: Area[] | undefined; movedOnTo: Area[]; finished: Area[] } {
  // No areas chosen means every area the account may reach: nothing to move on to.
  if (!chosen?.length) return { areas: chosen, movedOnTo: [], finished: [] };
  const answered = new Set([
    ...mastery.filter((m) => m.attemptsTotal > 0).map((m) => m.structureId),
    ...facts.filter((f) => f.attemptsTotal > 0).map((f) => f.structureId),
  ]);
  const unseenIn = (area: Area) => structures.filter((s) => !answered.has(s.id) && areasOf(s).includes(area)).length;
  const need = Math.max(1, Math.round(sessionCountFor(profile) * reviewNewShare(profile)));
  const areas = [...chosen];
  const counted = new Set<string>();
  let unseen = 0;
  const add = (area: Area) => {
    for (const s of structures) {
      if (!answered.has(s.id) && !counted.has(s.id) && areasOf(s).includes(area)) {
        counted.add(s.id);
        unseen++;
      }
    }
  };
  for (const area of areas) add(area);
  const finished = chosen.filter((a) => unseenIn(a) === 0);
  const movedOnTo: Area[] = [];
  if (unseen >= need) return { areas, movedOnTo, finished };
  // The next areas along from the last one chosen, wrapping round.
  const from = Math.max(...chosen.map((a) => AREAS.indexOf(a)));
  const order = [...AREAS.slice(from + 1), ...AREAS.slice(0, from + 1)];
  for (const area of order) {
    if (unseen >= need) break;
    if (areas.includes(area) || !entitledAreas.includes(area) || unseenIn(area) === 0) continue;
    areas.push(area);
    movedOnTo.push(area);
    add(area);
  }
  return { areas, movedOnTo, finished };
}
