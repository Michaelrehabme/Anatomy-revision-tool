import { describe, expect, it } from 'vitest';
import { createMemoryRepository } from '../../data/memoryRepository';
import { ALL_IMAGES, ALL_STRUCTURES } from '../../data/seed';
import { generateRevisionSet } from '../../lib/questionGenerators/generateSet';
import { AREAS } from '../../types/region';
import { isMuscle } from '../../types/structure';
import { updateMasteryAfterAttempt } from '../../lib/mastery';
import { creditEffect, creditGameAnswer, factQuestionFor, namingQuestionFor } from '../reviewCredit';

const NOW = new Date(2026, 11, 18, 12);
const days = (iso: string | undefined) => Math.round((new Date(iso!).getTime() - new Date(2026, 11, 18).getTime()) / 86_400_000);

function mcqNaming() {
  const set = generateRevisionSet(ALL_STRUCTURES, ALL_IMAGES, { types: ['mcq'], entitledAreas: AREAS, mode: 'practice', seed: 3, learnCardAttempts: 0 });
  const q = set.find((x) => x.promptKind === 'identify');
  if (!q) throw new Error('no naming MCQ');
  return q;
}

describe('creditEffect', () => {
  it('follows the setting and the game', () => {
    expect(creditEffect(true, 'both')).toBe('push-back');
    expect(creditEffect(false, 'both')).toBe('bring-forward');
    expect(creditEffect(false, 'both', true)).toBe('none');
    expect(creditEffect(false, 'push-only')).toBe('none');
    expect(creditEffect(true, 'push-only')).toBe('push-back');
    expect(creditEffect(true, 'off')).toBe('none');
  });
});

describe('creditGameAnswer', () => {
  it('pushes a right answer back halfway between what Medium and Easy would give', async () => {
    const repo = createMemoryRepository();
    const q = mcqNaming();
    const base = { structureId: q.structureId, userId: 'u1', correct: true };
    const medium = updateMasteryAfterAttempt(undefined, { ...base, confidence: 'medium' }, NOW).intervalDays!;
    const easy = updateMasteryAfterAttempt(undefined, { ...base, confidence: 'easy' }, NOW).intervalDays!;
    expect(easy).toBeGreaterThan(medium);
    await creditGameAnswer(repo, 'u1', q, true, { mode: 'both', sessionId: 'g1', now: NOW });
    const row = await repo.getMasteryForStructure('u1', q.structureId);
    expect(row?.intervalDays).toBe(Math.round((medium + easy) / 2));
    expect(days(row?.dueAt)).toBe(Math.round((medium + easy) / 2));
  });

  it('brings a wrong answer forward to tomorrow', async () => {
    const repo = createMemoryRepository();
    const q = mcqNaming();
    await creditGameAnswer(repo, 'u1', q, false, { mode: 'both', sessionId: 'g1', now: NOW });
    const row = await repo.getMasteryForStructure('u1', q.structureId);
    expect(days(row?.dueAt)).toBe(1);
  });

  it('leaves reviews alone for a wrong answer under push-only, and for anything when off', async () => {
    const repo = createMemoryRepository();
    const q = mcqNaming();
    expect(await creditGameAnswer(repo, 'u1', q, false, { mode: 'push-only', sessionId: 'g1', now: NOW })).toBe('none');
    expect(await creditGameAnswer(repo, 'u1', q, true, { mode: 'off', sessionId: 'g1', now: NOW })).toBe('none');
    expect(await repo.getMasteryForStructure('u1', q.structureId)).toBeFalsy();
  });

  it('moves a fact’s own row for a Pass the Patella answer, not the naming row', async () => {
    const repo = createMemoryRepository();
    const muscle = ALL_STRUCTURES.find(isMuscle)!;
    await creditGameAnswer(repo, 'u1', factQuestionFor(muscle, 'nerve', 'pass-the-patella'), true, { mode: 'both', sessionId: 'g1', now: NOW });
    const facts = await repo.listFactMastery('u1');
    expect(facts.map((f) => [f.structureId, f.promptKind])).toEqual([[muscle.id, 'nerve']]);
    expect(await repo.getMasteryForStructure('u1', muscle.id)).toBeFalsy();
  });

  it('credits a Clue Ladder guess to naming', async () => {
    const repo = createMemoryRepository();
    const muscle = ALL_STRUCTURES.find(isMuscle)!;
    await creditGameAnswer(repo, 'u1', namingQuestionFor(muscle, 'none', 'clue-ladder'), true, { mode: 'both', sessionId: 'g1', now: NOW });
    const row = await repo.getMasteryForStructure('u1', muscle.id);
    expect(row?.attemptsCorrect).toBe(1);
  });
});
