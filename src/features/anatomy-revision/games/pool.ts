/**
 * The questions a game asks, drawn from the app's own question generators
 * (concepts doc, "Question pool"), so games need no new content and every
 * answer is checked the way the rest of the app checks it.
 *
 * A game question keeps the question it came from (`source`), so its answer
 * can be credited to the student's reviews like any other (games/reviewCredit.ts).
 */
import type { AnatomyContent } from '../hooks/useAnatomyContent';
import { generateRevisionSet } from '../lib/questionGenerators/generateSet';
import { createRng, shuffle } from '../lib/rng';
import type { LocateQuestion, QuestionType, RevisionQuestion } from '../types/question';
import { isLocateQuestion, isMcqQuestion, isOinaQuestion, isTypedIdentifyQuestion } from '../types/question';
import type { Area } from '../types/region';
import type { Category } from '../types/structure';
import type { GameKind } from './catalog';

interface GameQuestionBase {
  id: string;
  structureId: string;
  source: RevisionQuestion;
  prompt: string;
  /** Extra lines under the prompt (the bullet layout some MCQs use). */
  promptLines?: string[];
  /** A picture to show with the prompt. */
  imageId?: string;
}

export interface ChoiceGameQuestion extends GameQuestionBase {
  kind: 'choice';
  choices: string[];
  correctIndex: number;
}

export interface TypedGameQuestion extends GameQuestionBase {
  kind: 'typed';
  accepted: string[];
  /** The answer to show after it is marked. */
  answer: string;
  hints: 'full' | 'none';
}

export interface TapGameQuestion extends GameQuestionBase {
  kind: 'tap';
  source: LocateQuestion;
}

export type GameQuestion = ChoiceGameQuestion | TypedGameQuestion | TapGameQuestion;

const TYPES_FOR: Record<GameKind, QuestionType[]> = {
  choice: ['mcq', 'oina'],
  typed: ['identify-typed'],
  tap: ['locate'],
};

/**
 * OINA's select wording asks for every right answer ("Select every nerve
 * supply of latissimus dorsi."). Games only take the ones with a single right
 * answer and ask for one pick, so they ask it as one.
 */
export function singleAnswerPrompt(prompt: string): string {
  const every = /^Select every (.+?) of (.+)\.$/.exec(prompt);
  if (every) return `What is the ${every[1]} of ${every[2]}?`;
  return prompt.replace(/ Select every other artery that also supplies it\.$/, ' Which other artery also supplies it?');
}

/** One app question as a game question, or null for a shape games don't ask (several right answers, attachments to type). */
export function toGameQuestion(q: RevisionQuestion, structureName: (id: string) => string): GameQuestion | null {
  const base = { id: q.id, structureId: q.structureId, source: q };
  if (isMcqQuestion(q)) {
    return { ...base, kind: 'choice', prompt: q.prompt, promptLines: q.promptLines, imageId: q.promptImageId, choices: q.choices, correctIndex: q.correctIndex };
  }
  if (isOinaQuestion(q) && q.format === 'select' && q.correctIndices.length === 1) {
    return { ...base, kind: 'choice', prompt: singleAnswerPrompt(q.prompt), choices: q.choices, correctIndex: q.correctIndices[0] };
  }
  if (isTypedIdentifyQuestion(q)) {
    return {
      ...base,
      kind: 'typed',
      prompt: q.prompt,
      promptLines: q.promptLines,
      imageId: q.promptImageId,
      accepted: q.acceptedAnswers,
      answer: structureName(q.structureId),
      hints: q.hints ?? 'full',
    };
  }
  if (isLocateQuestion(q)) {
    return { ...base, kind: 'tap', source: q, prompt: q.prompt, imageId: q.imageId };
  }
  return null;
}

export interface PoolOptions {
  kinds: GameKind[];
  /** Empty: every area the player may use. */
  areas: Area[];
  /** Empty: every type the game allows. */
  categories: Category[];
  /** Types the game allows; used when `categories` is empty. */
  allowedCategories: Category[];
  entitledAreas: readonly Area[];
  count: number;
  seed?: number;
  /** Typed questions with or without hints, where the game sets it (Three Lives' top level). */
  typedHints?: 'full' | 'none';
}

/**
 * `count` game questions of the asked kinds, mixed, one per structure where
 * there are enough structures. Fewer when the choices leave fewer.
 */
export function buildGamePool(content: Pick<AnatomyContent, 'structures' | 'images' | 'sources' | 'structuresById'>, options: PoolOptions): GameQuestion[] {
  const seed = options.seed ?? Date.now();
  const types = [...new Set(options.kinds.flatMap((k) => TYPES_FOR[k]))];
  if (types.length === 0) return [];
  const raw = generateRevisionSet(
    content.structures,
    content.images,
    {
      types,
      entitledAreas: options.entitledAreas,
      areas: options.areas.length ? options.areas : undefined,
      categories: options.categories.length ? options.categories : options.allowedCategories,
      mode: 'practice',
      seed,
      learnCardAttempts: 0,
      oinaForceFormat: 'select',
    },
    content.sources,
  );
  const name = (id: string) => content.structuresById.get(id)?.name ?? id;
  const all = raw
    .map((q) => toGameQuestion(q, name))
    .filter((q): q is GameQuestion => q !== null)
    .map((q) => (q.kind === 'typed' && options.typedHints ? { ...q, hints: options.typedHints } : q));

  // Spread across kinds and structures: take round-robin by kind, skipping a
  // structure already asked until every structure has had a turn.
  const rng = createRng(seed + 1);
  const byKind = new Map<GameKind, GameQuestion[]>();
  for (const q of shuffle(all, rng)) {
    if (!options.kinds.includes(q.kind)) continue;
    byKind.set(q.kind, [...(byKind.get(q.kind) ?? []), q]);
  }
  const queues = options.kinds.map((k) => byKind.get(k) ?? []).filter((list) => list.length);
  const out: GameQuestion[] = [];
  const usedStructures = new Set<string>();
  let pass = 0;
  while (out.length < options.count && queues.some((list) => list.length) && pass < 4) {
    let took = false;
    for (const list of queues) {
      if (out.length >= options.count) break;
      const at = list.findIndex((q) => pass > 0 || !usedStructures.has(q.structureId));
      if (at < 0) continue;
      const [q] = list.splice(at, 1);
      out.push(q);
      usedStructures.add(q.structureId);
      took = true;
    }
    if (!took) pass++;
  }
  return out;
}

/** How many questions the choices could give, for the setup screen. */
export function poolSize(content: Pick<AnatomyContent, 'structures' | 'images' | 'sources' | 'structuresById'>, options: Omit<PoolOptions, 'count'>): number {
  return buildGamePool(content, { ...options, count: 1000, seed: 1 }).length;
}
