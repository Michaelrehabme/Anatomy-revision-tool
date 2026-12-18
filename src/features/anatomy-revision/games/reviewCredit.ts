/**
 * Game answers count towards the review schedule, so playing is still
 * revision (owner, 18 Dec 2026; concepts doc, "Counts towards revision").
 *
 * - A right answer pushes the question back by a gap halfway between what a
 *   Medium and an Easy rating would give.
 * - A wrong answer brings it forward to tomorrow, as a wrong answer in a
 *   session does, unless the player chose "push back only", or the game is a
 *   fast one (Tap Rush) where a rushed miss is no sign of forgetting.
 * - "Off" leaves reviews alone.
 *
 * One answer moves one row, chosen as a session's answer is
 * (useRevisionSession's scheduleTarget): naming on the structure's row, a fact
 * or a tap on its own row. The answer is also recorded as an attempt, so it
 * shows in accuracy and weakest structures like any other.
 */
import type { AnatomyRepository } from '../data/repository';
import { scheduleTarget } from '../hooks/useRevisionSession';
import { dueDateAfter } from '../lib/dueDay';
import { updateFactMasteryAfterAttempt } from '../lib/factMastery';
import { updateMasteryAfterAttempt } from '../lib/mastery';
import { nextWrongInARow } from '../lib/relearn';
import type { FactMastery, StructureMastery } from '../types/attempt';
import type { OinaTypedQuestion, RevisionQuestion, TypedIdentifyQuestion } from '../types/question';
import { areasOf, type AnatomyStructure } from '../types/structure';
import type { ReviewCreditMode } from './settings';

export interface CreditOptions {
  mode: ReviewCreditMode;
  /** The game only pushes back (catalog `pushOnly`). */
  pushOnly?: boolean;
  sessionId: string;
  durationMs?: number;
  selectedAnswer?: string;
  correctAnswer?: string;
  now?: Date;
}

/** What an answer does to reviews under these settings. */
export function creditEffect(correct: boolean, mode: ReviewCreditMode, pushOnly = false): 'push-back' | 'bring-forward' | 'none' {
  if (mode === 'off') return 'none';
  if (correct) return 'push-back';
  return mode === 'both' && !pushOnly ? 'bring-forward' : 'none';
}

/** Halfway between two rows' gaps: the row as Medium left it, due at the midpoint of the Medium and Easy gaps. */
function between<T extends { intervalDays?: number; dueAt?: string }>(medium: T, easy: T, now: Date): T {
  const intervalDays = Math.max(1, Math.round(((medium.intervalDays ?? 1) + (easy.intervalDays ?? 1)) / 2));
  return { ...medium, intervalDays, dueAt: dueDateAfter(now, intervalDays) };
}

/** Credits one game answer. Resolves to what it did; never throws for a storage failure (the game goes on). */
export async function creditGameAnswer(
  repository: AnatomyRepository,
  userId: string,
  question: RevisionQuestion,
  correct: boolean,
  options: CreditOptions,
): Promise<'push-back' | 'bring-forward' | 'none'> {
  const effect = creditEffect(correct, options.mode, options.pushOnly);
  if (effect === 'none') return effect;
  const now = options.now ?? new Date();
  try {
    const attemptNumber = await repository.recordQuestionExposure(userId, question.id);
    await repository.recordAttempt({
      id: `attempt-${options.sessionId}-${question.id}-${now.getTime()}-${Math.random().toString(36).slice(2, 8)}`,
      userId,
      sessionId: options.sessionId,
      questionId: question.id,
      questionType: question.type,
      structureId: question.structureId,
      promptKind: question.promptKind,
      region: question.region,
      category: question.category,
      correct,
      selectedAnswer: options.selectedAnswer,
      correctAnswer: options.correctAnswer,
      attemptNumber,
      timestamp: now.toISOString(),
      durationMs: options.durationMs,
    });

    const target = scheduleTarget(question);
    if (target.skill === 'identify') {
      const existing = (await repository.getMasteryForStructure(userId, question.structureId)) ?? undefined;
      const params = { structureId: question.structureId, userId, correct, askedRung: target.askedRung };
      let next: StructureMastery = correct
        ? between(
            updateMasteryAfterAttempt(existing, { ...params, confidence: 'medium' }, now),
            updateMasteryAfterAttempt(existing, { ...params, confidence: 'easy' }, now),
            now,
          )
        : updateMasteryAfterAttempt(existing, { ...params, confidence: 'hard' }, now);
      next = { ...next, wrongInARow: nextWrongInARow(existing?.wrongInARow, correct) };
      await repository.upsertMastery(next);
    } else {
      const rows = await repository.listFactMastery(userId);
      const skill = target.skill;
      const existing = rows.find((f) => f.structureId === question.structureId && f.promptKind === skill);
      const input = { userId, structureId: question.structureId, promptKind: skill, correct, askedStage: target.askedStage, now };
      let next: FactMastery = correct
        ? between(
            updateFactMasteryAfterAttempt(existing, { ...input, confidence: 'medium' }),
            updateFactMasteryAfterAttempt(existing, { ...input, confidence: 'easy' }),
            now,
          )
        : updateFactMasteryAfterAttempt(existing, { ...input, confidence: 'hard' });
      next = { ...next, wrongInARow: nextWrongInARow(existing?.wrongInARow, correct) };
      await repository.upsertFactMastery(next);
    }
  } catch (err) {
    console.error('Could not count a game answer towards reviews:', err);
  }
  return effect;
}

/**
 * A question for an answer that came from no generated question: Clue Ladder's
 * guess at a muscle (naming, typed) and Pass the Patella's muscle for a nerve
 * or action prompt (that fact, typed with no hints). Built so the answer is
 * credited and recorded exactly as the matching session question would be.
 */
export function namingQuestionFor(structure: AnatomyStructure, hints: 'full' | 'none', gameId: string): TypedIdentifyQuestion {
  return {
    id: `game:${gameId}:identify:${structure.id}`,
    type: 'identify-typed',
    structureId: structure.id,
    region: structure.region,
    subregion: structure.subregion,
    area: areasOf(structure)[0],
    category: structure.category,
    difficulty: structure.difficulty,
    promptKind: 'identify',
    prompt: 'Which muscle is this?',
    acceptedAnswers: [structure.name],
    hints,
    explanation: '',
  };
}

export function factQuestionFor(structure: AnatomyStructure, promptKind: 'nerve' | 'action', gameId: string): OinaTypedQuestion {
  return {
    id: `game:${gameId}:${promptKind}:${structure.id}`,
    type: 'oina',
    format: 'typed',
    structureId: structure.id,
    region: structure.region,
    subregion: structure.subregion,
    area: areasOf(structure)[0],
    category: structure.category,
    difficulty: structure.difficulty,
    promptKind,
    prompt: '',
    explanation: '',
    slots: [],
    hints: 'none',
  };
}
