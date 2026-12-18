import type { AnatomyContent } from '../../hooks/useAnatomyContent';
import type { Area } from '../../types/region';
import type { QuestionType, RevisionQuestion } from '../../types/question';
import type { Difficulty } from '../../types/structure';
import { generateRevisionSet } from '../questionGenerators/generateSet';
import type { GameFilters } from './rules';

/**
 * A game's questions, drawn the way a Custom session draws them: the same
 * generators, the same filters, and the same paywall (`entitledAreas` is the
 * last line of it, see RevisionSetConfig).
 *
 * Choice questions only for the timed games: a multiple choice question or an
 * OINA question in its select form. `kinds` 'locate' is for Tap Rush.
 */
export function buildGameQuestions(
  content: Pick<AnatomyContent, 'structures' | 'images' | 'sources'>,
  entitledAreas: readonly Area[],
  filters: GameFilters,
  kinds: 'choice' | 'locate',
  count: number,
  seed: number = Date.now(),
  difficulty: Difficulty | undefined = filters.difficulty,
): RevisionQuestion[] {
  const types: QuestionType[] = kinds === 'locate' ? ['locate'] : ['mcq', 'oina'];
  const questions = generateRevisionSet(
    content.structures,
    content.images,
    {
      types,
      areas: filters.areas.length ? filters.areas : undefined,
      entitledAreas,
      categories: filters.categories.length ? filters.categories : undefined,
      difficulty,
      mode: 'assessment',
      count: count * 2,
      seed,
      oinaForceFormat: 'select',
      learnCardAttempts: 0,
    },
    content.sources,
  );
  const usable = questions.filter((q) =>
    kinds === 'locate' ? q.type === 'locate' : q.type === 'mcq' ? !q.reask && q.choices.length >= 2 : q.type === 'oina' && q.format === 'select',
  );
  // One question per structure, so a short game isn't three questions on the deltoid.
  const seen = new Set<string>();
  const out: RevisionQuestion[] = [];
  for (const q of usable) {
    if (seen.has(q.structureId)) continue;
    seen.add(q.structureId);
    out.push(q);
    if (out.length === count) break;
  }
  return out;
}

/** The right answer(s) of a choice question, as indexes into its choices. */
export function correctChoiceIndexes(q: RevisionQuestion): number[] {
  if (q.type === 'mcq') return [q.correctIndex];
  if (q.type === 'oina' && q.format === 'select') return q.correctIndices;
  return [];
}

export function questionPrompt(q: RevisionQuestion): string {
  return 'prompt' in q ? q.prompt : '';
}
