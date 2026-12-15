import type { Category, Difficulty } from './structure';
import type { ImageMode } from './image';
import type { Area, Region, SubRegion } from './region';

export type QuestionType = 'flashcard' | 'mcq' | 'locate' | 'fill-blank' | 'identify-typed' | 'multi-select' | 'oina';

export type PromptKind =
  | 'identify'
  | 'origin'
  | 'insertion'
  | 'nerve'
  | 'action'
  | 'attachment'
  | 'articulation'
  | 'group-membership'
  // --- Clinical layer (CR-010) ---
  | 'myotome'
  | 'palpation'
  | 'special-test'
  | 'injury-mechanism'
  | 'functional'
  // --- Joints (CR-014) ---
  | 'joint-type'
  | 'joint-movement'
  // --- Blood supply (29 Sep 2026) ---
  | 'blood-supply'
  | 'blood-supply-assisting'
  | 'blood-supply-rating'
  // --- A locate question answered in words (4 Oct 2026) ---
  // Never generated into a set: it is what an ANSWER is recorded as when a
  // locate question is answered by description (lib/answerRoute.ts).
  | 'described-region';

interface RevisionQuestionBase {
  id: string;
  type: QuestionType;
  structureId: string;
  region: Region;
  subregion?: SubRegion;
  /** The area this question belongs to (CR-017) — what session headers show, since areas
   * are what the user filtered by. Region is too coarse to name here: a knee question
   * labelled "Lower Leg & Foot" contradicts the "Knee" chip they picked. */
  area?: Area;
  category: Category;
  difficulty: Difficulty;
  promptKind: PromptKind;
}

export interface FlashcardQuestion extends RevisionQuestionBase {
  type: 'flashcard';
  front: { text?: string; imageId?: string };
  back: { text: string; imageId?: string };
}

export interface MCQQuestion extends RevisionQuestionBase {
  type: 'mcq';
  prompt: string;
  /**
   * Set for "which structure is highlighted" style questions. The UI looks
   * up the matching HotspotPolygon on this image for structureId to draw the
   * highlight — polygon data is never duplicated onto the question itself.
   */
  promptImageId?: string;
  /**
   * Short lines shown under the prompt as bullet points, in place of a clue
   * sentence: a ligament's "Attaches to: …" sites, one per sourced attachment.
   */
  promptLines?: string[];
  /** 4 shuffled choices (1 correct + up to 3 distractors; may be fewer if the pool is small). */
  choices: string[];
  correctIndex: number;
  explanation: string;
  /**
   * The card that teaches this question's answer, carried so the session can
   * show it again when the student has missed the skill three times running
   * (lib/relearn.ts). Attached in practice sessions only, never in an exam.
   */
  relearnCard?: FlashcardQuestion;
  /**
   * Set on the copy of a question asked again after its card: practice, not
   * scored, so it moves neither the score nor the review schedule.
   */
  reask?: boolean;
}

export interface LocateQuestion extends RevisionQuestionBase {
  type: 'locate';
  /** The opening picture — for a rotation set, the angle where the target shows best. */
  imageId: string;
  imageMode: ImageMode;
  targetStructureId: string;
  /**
   * The other angles of the same picture the student may turn to, in angle
   * order, `imageId` included. Present only for images rendered as a rotation
   * set (the ligament plates first). One question per structure, not one per
   * angle: a student who turns the joint to find the ligament has answered
   * one question, and the scheduler should count it once. Each frame carries
   * its own hotspots, so the hit test runs against whichever angle is showing.
   */
  frameImageIds?: string[];
  /** Multiplies the target polygon's hit area for a slightly forgiving click radius. */
  toleranceMultiplier?: number;
  prompt: string;
}

export interface FillBlankQuestion extends RevisionQuestionBase {
  type: 'fill-blank';
  /** Text rendered before the blank. */
  before: string;
  /** Text rendered after the blank. */
  after: string;
  /** The blanked word/phrase the student must supply. */
  answer: string;
  /** The original, unblanked statement — shown as feedback after answering. */
  fullStatement: string;
  /**
   * The bone or landmark the statement was authored on, shown above it. The
   * statements are notes ON a structure ("Rectus femoris origin", on the
   * AIIS), and with the name left off 204 of the 308 read "____ origin" and
   * nothing else (found 8 Oct 2026). Optional only for questions built
   * before it existed.
   */
  subject?: string;
  /**
   * The separate things that fill the blank, one text box each, when there is
   * more than one: "____ insertion" on the greater trochanter is gluteus
   * medius, gluteus minimus and piriformis, and "Gluteus medius/minimus" is
   * two muscles however it was authored. Graded in any order; all of them
   * make the question right. Absent means one box, taking `answer`.
   */
  answers?: string[];
  /**
   * Per answer, the same answer with its bone said or left off: "lesser
   * trochanter of the femur" fills a blank on the femur, and "manubrium" one
   * authored as "manubrium of the sternum" (student report, 1 Nov 2026).
   * Another bone's name is still wrong.
   */
  alsoAccepted?: Record<string, string[]>;
}

export interface TypedIdentifyQuestion extends RevisionQuestionBase {
  type: 'identify-typed';
  prompt: string;
  /** The picture asked about. Absent for a ligament, asked from its attachments in `promptLines`. */
  promptImageId?: string;
  /** Bullet points under the prompt: a ligament's "Attaches to: …" sites (ligamentClue.ts). */
  promptLines?: string[];
  /** Structure name plus any aliases — any of these count as correct. */
  acceptedAnswers: string[];
  /**
   * One extra box per attachment, for ligaments: a two-attachment ligament
   * gets two, graded order-independently by lib/oinaAnswer's gradeTypedSlots.
   * A bonus: the name alone decides whether the question is right (10 Oct
   * 2026). The boxes are marked so the student sees which sites they had.
   * Absent for everything that is not a ligament.
   */
  attachmentSlots?: { label: string; accepted: string[] }[];
  /**
   * Whether the letter-count and first-letter hints are shown. 'none' is the
   * top rung of the difficulty ladder (lib/ladder.ts) and pays more XP.
   * Absent means 'full', so every existing question keeps its hints.
   */
  hints?: 'full' | 'none';
  explanation: string;
}

/**
 * "Select all that apply" — CR-010, built from the byNerve/byAction reverse
 * indexes (e.g. "select ALL muscles innervated by the ulnar nerve", or the
 * inverted "which of these does NOT contribute to shoulder abduction").
 * Scored partially, not all-or-nothing — see lib/multiSelectScoring.ts.
 */
export interface MultiSelectQuestion extends RevisionQuestionBase {
  type: 'multi-select';
  prompt: string;
  choices: string[];
  /** Indices into `choices` the student should select. */
  correctIndices: number[];
  explanation: string;
}

/** The four muscle facts OINA Cards drill (CR-018). */
export const MUSCLE_FACT_KINDS = ['origin', 'insertion', 'nerve', 'action'] as const;
/**
 * Blood-supply facts (29 Sep 2026), on the same select -> typed track, for
 * every family but landmarks: the primary artery (one box) and the arteries
 * that assist (one box each).
 */
export const BLOOD_FACT_KINDS = ['blood-supply', 'blood-supply-assisting'] as const;
/** Every fact the fact track drills. The name predates blood supply joining it. */
export const OINA_PROMPT_KINDS = [...MUSCLE_FACT_KINDS, ...BLOOD_FACT_KINDS] as const;
export type OinaPromptKind = (typeof OINA_PROMPT_KINDS)[number];
/**
 * BLOOD SUPPLY IS TAUGHT, NOT MARKED (owner's decision, 12 October 2026).
 *
 * It was asked on the fact track and as "how rich is the supply", and a
 * structure could not be mastered without it. Two things were wrong with
 * that. The ratings have no source: for 103 muscles "rich" or "moderate" was
 * a count of how many arteries a source happened to list. And which artery
 * supplies a muscle is rarely what this app's students are examined on. So
 * until the content is sourced and its purpose settled, blood supply is a
 * flashcard (questionGenerators/flashcards.ts) and a line on the structure's
 * card, and nothing is scored on it.
 *
 * ONE SWITCH, because every place that asks or counts it reads this: the
 * fact track, the rating question, the setup screens, and what mastery
 * requires (lib/factMastery.ts). The kinds themselves stay in the types: a
 * student's history holds answers recorded under them.
 */
export const BLOOD_SUPPLY_SCORED: boolean = false;
/**
 * AND, UNTIL IT IS SOURCED, NOT TAUGHT IN A SESSION EITHER (owner's
 * decision, 15 October 2026). No blood supply flashcard, and no blood supply
 * line on the back of a card or in an answer's explanation. It stays on the
 * structure's own page (shared/BloodSupplyFacts), which is reference and not
 * part of the question pool.
 */
export const BLOOD_SUPPLY_TAUGHT: boolean = false;
/**
 * The sourced healing cards that replace it (data/seed/healing.seed.ts):
 * why a structure heals well or badly, with the source on the card. Not
 * scored, like every flashcard.
 */
export const HEALING_CARDS: boolean = true;
/** The facts a session may ask on the fact track, and a setup screen may offer. */
export const ASKED_FACT_KINDS: readonly OinaPromptKind[] = BLOOD_SUPPLY_SCORED ? OINA_PROMPT_KINDS : MUSCLE_FACT_KINDS;
/**
 * A fact whose progress is tracked. "How rich" is asked only as multiple
 * choice, so it never reaches typed recall; it is still a fact a structure
 * must know to be mastered (lib/masteryLevel.ts).
 */
/**
 * Every question kind except naming (2 Oct 2026). Each gets its own progress
 * row and its own review schedule (FactMastery), so knowing the deltoid's
 * name well and its origin badly are two different things to the scheduler.
 * Naming stays on StructureMastery.
 */
/**
 * A question type with its own row and schedule: every prompt kind but naming,
 * plus 'locate' — the tap-to-locate questions (owner, 14 Dec 2026: "Taps need
 * to gradually get more distant as people get them right as we arent
 * progressing them, use the same progression as our current questions").
 * 'locate' is never a question's promptKind; it is the row a locate answer
 * moves (lib/factMastery.ts skillOf).
 */
export type FactKind = Exclude<PromptKind, 'identify'> | 'locate';

export function isBloodFactKind(kind: string): kind is (typeof BLOOD_FACT_KINDS)[number] {
  return (BLOOD_FACT_KINDS as readonly string[]).includes(kind);
}

interface OinaQuestionBase extends RevisionQuestionBase {
  type: 'oina';
  promptKind: OinaPromptKind;
  prompt: string;
  /**
   * Scoped to the fact being asked — NOT summarizeStructure, which prints
   * origin, insertion, nerve and action together. OINA emits four questions
   * per muscle and a shuffled session routinely places them near each other,
   * so the full summary would hand over the next three answers.
   */
  explanation: string;
}

/**
 * Recognition phase: "select every origin of X". Unlike MultiSelectQuestion
 * this is scored all-or-nothing — the whole point is knowing the complete
 * set, so partial credit would defeat it. Any number of choices may be
 * correct, up to all of them.
 */
export interface OinaSelectQuestion extends OinaQuestionBase {
  format: 'select';
  choices: string[];
  /** Indices into `choices`; every one must be selected and nothing else. */
  correctIndices: number[];
}

/**
 * Recall phase: one box per authored value, so biceps femoris' two origins
 * are two boxes. Graded order-independently — see lib/oinaAnswer.ts.
 */
export interface OinaTypedQuestion extends OinaQuestionBase {
  format: 'typed';
  slots: { label: string; accepted: string[] }[];
  /**
   * The letter-count and first-letter hints, per box — the same two the
   * naming ladder gives. 'full' on the first typed stage, 'none' once earned
   * (lib/factMastery.ts). Absent reads as 'none', which is how typed recall
   * always ran before the hinted stage existed.
   */
  hints?: 'full' | 'none';
}

/**
 * One QuestionType with the format as a nested discriminant, rather than two
 * members. The format is never a user choice — it escalates per (muscle,
 * fact) with the student's own accuracy (see lib/factMastery.ts) — and two
 * members would have to be selected together everywhere, while silently
 * breaking adaptive mode: pickAdaptiveQuestionType's ladder is a flat
 * QuestionType[], so neither member would appear in any tier and every
 * adaptive session would fall through to the first one requested.
 */
export type OinaQuestion = OinaSelectQuestion | OinaTypedQuestion;

export type RevisionQuestion =
  | FlashcardQuestion
  | MCQQuestion
  | LocateQuestion
  | FillBlankQuestion
  | TypedIdentifyQuestion
  | MultiSelectQuestion
  | OinaQuestion;

export const isFlashcardQuestion = (q: RevisionQuestion): q is FlashcardQuestion => q.type === 'flashcard';
export const isMcqQuestion = (q: RevisionQuestion): q is MCQQuestion => q.type === 'mcq';
export const isLocateQuestion = (q: RevisionQuestion): q is LocateQuestion => q.type === 'locate';
export const isFillBlankQuestion = (q: RevisionQuestion): q is FillBlankQuestion => q.type === 'fill-blank';
export const isTypedIdentifyQuestion = (q: RevisionQuestion): q is TypedIdentifyQuestion =>
  q.type === 'identify-typed';
export const isMultiSelectQuestion = (q: RevisionQuestion): q is MultiSelectQuestion => q.type === 'multi-select';
export const isOinaQuestion = (q: RevisionQuestion): q is OinaQuestion => q.type === 'oina';
