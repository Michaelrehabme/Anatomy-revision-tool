import type { AnatomyRepository } from '../../data/repository';
import type { RevisionQuestion } from '../../types/question';
import type { FactMastery, RevisionSessionSummary, StructureMastery, UserAttempt } from '../../types/attempt';
import { CATEGORIES } from '../../types/structure';
import { updateMasteryAfterAttempt } from '../mastery';
import { updateFactMasteryAfterAttempt } from '../factMastery';
import { dueDateAfter } from '../dueDay';
import { scheduleTarget } from '../../hooks/useRevisionSession';
import type { ReviewsMode } from './rules';

/**
 * A game answer counts as revision (owner, 18 Dec 2026):
 *   right  the question moves back by a gap halfway between Medium and Easy
 *   wrong  it comes back sooner, as any wrong answer does (rated Hard)
 * The player's "Count towards my reviews" setting can make it push back only,
 * or leave reviews alone. A fast game (Tap Rush, Sprint Lane) never brings a
 * question forward: a rushed wrong tap shouldn't drag a structure back.
 */
export function shouldRecord(mode: ReviewsMode, correct: boolean, fast: boolean): boolean {
  if (mode === 'off') return false;
  if (correct) return true;
  return mode === 'both' && !fast;
}

/** Halfway between two schedules: the easier row, with the gap between the two. */
export function between<T extends { intervalDays?: number; dueAt?: string }>(medium: T, easy: T, now: Date): T {
  if (medium.intervalDays === undefined || easy.intervalDays === undefined) return easy;
  const days = Math.max(1, Math.round((medium.intervalDays + easy.intervalDays) / 2));
  return { ...easy, intervalDays: days, dueAt: dueDateAfter(now, days) };
}

export interface GameAnswer {
  question: RevisionQuestion;
  correct: boolean;
  durationMs: number;
  selectedAnswer?: string;
  correctAnswer?: string;
}

export async function recordGameAnswer(
  repository: AnatomyRepository,
  userId: string,
  gameSessionId: string,
  answer: GameAnswer,
  mode: ReviewsMode,
  fast: boolean,
  now: Date = new Date(),
): Promise<void> {
  const { question, correct } = answer;
  if (!shouldRecord(mode, correct, fast)) return;
  const target = scheduleTarget(question);

  const attemptNumber = await repository.recordQuestionExposure(userId, question.id);
  const attempt: UserAttempt = {
    id: `attempt-${gameSessionId}-${question.id}-${now.getTime()}`,
    userId,
    sessionId: gameSessionId,
    questionId: question.id,
    questionType: question.type,
    structureId: question.structureId,
    promptKind: question.promptKind,
    region: question.region,
    category: question.category,
    correct,
    selectedAnswer: answer.selectedAnswer,
    correctAnswer: answer.correctAnswer,
    attemptNumber,
    timestamp: now.toISOString(),
    durationMs: answer.durationMs,
  };
  await repository.recordAttempt(attempt);

  if (target.skill === 'identify') {
    const existing = (await repository.getMasteryForStructure(userId, question.structureId)) ?? undefined;
    const base = { structureId: question.structureId, userId, correct, durationMs: answer.durationMs, askedRung: target.askedRung };
    const next: StructureMastery = correct
      ? between(updateMasteryAfterAttempt(existing, { ...base, confidence: 'medium' }), updateMasteryAfterAttempt(existing, { ...base, confidence: 'easy' }), now)
      : updateMasteryAfterAttempt(existing, base);
    await repository.upsertMastery(next);
    return;
  }

  const rows = await repository.listFactMastery(userId);
  const existing = rows.find((f) => f.structureId === question.structureId && f.promptKind === target.skill);
  const base = { userId, structureId: question.structureId, promptKind: target.skill, correct, askedStage: target.askedStage, now };
  const next: FactMastery = correct
    ? between(updateFactMasteryAfterAttempt(existing, { ...base, confidence: 'medium' }), updateFactMasteryAfterAttempt(existing, { ...base, confidence: 'easy' }), now)
    : updateFactMasteryAfterAttempt(existing, base);
  await repository.upsertFactMastery(next);

  // A tap on a structure never answered before is how the player meets it,
  // as in a revision session (useRevisionSession): start its naming row too.
  if (target.skill === 'locate') {
    const naming = await repository.getMasteryForStructure(userId, question.structureId);
    if (!(naming && naming.attemptsTotal > 0)) {
      await repository.upsertMastery(
        updateMasteryAfterAttempt(naming ?? undefined, { structureId: question.structureId, userId, correct, durationMs: answer.durationMs, askedRung: null }),
      );
    }
  }
}

/**
 * A finished game, filed like a revision session so it counts as a day
 * studied for the streak (owner, 19 Dec 2026). It carries no per-category
 * breakdown: the answers themselves are recorded one by one above.
 */
export function gameSessionSummary(id: string, userId: string, startedAt: string, answered: number, correct: number, now: Date = new Date()): RevisionSessionSummary {
  return {
    id,
    userId,
    startedAt: startedAt || now.toISOString(),
    finishedAt: now.toISOString(),
    questionTypes: [],
    totalQuestions: answered,
    correctCount: correct,
    breakdownByCategory: Object.fromEntries(CATEGORIES.map((c) => [c, { total: 0, correct: 0 }])) as RevisionSessionSummary['breakdownByCategory'],
    breakdownByRegion: {},
    missedStructureIds: [],
  };
}
