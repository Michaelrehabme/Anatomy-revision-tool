import { describe, expect, it } from 'vitest';
import { actionWithoutAttachment, buildMcqQuestions } from '../questionGenerators/mcq';
import { ALL_IMAGES, ALL_STRUCTURES } from '../../data/seed';
import { buildIndexes } from '../indexes';
import { createRng } from '../rng';

describe('an action question', () => {
  it('drops the attachment from an action sentence (student report, 3 Nov 2026)', () => {
    expect(actionWithoutAttachment('Laterally flexes the neck and assists inspiration; arises from the transverse processes C3–C6.')).toBe(
      'Laterally flexes the neck and assists inspiration.',
    );
    expect(actionWithoutAttachment('Extends the hip; flexes the knee; inserts on the medial condyle of the tibia.')).toBe('Extends the hip; flexes the knee.');
    expect(actionWithoutAttachment('Flexes the elbow.')).toBe('Flexes the elbow.');
  });

  it('names no attachment in any choice, and every choice is different', () => {
    const questions = buildMcqQuestions(ALL_STRUCTURES, ALL_IMAGES, buildIndexes(ALL_STRUCTURES), createRng(7), { promptKinds: ['action'] });
    expect(questions.length).toBeGreaterThan(100);
    for (const q of questions) {
      for (const choice of q.choices) expect(choice, q.id).not.toMatch(/arises from|inserts on/);
      expect(new Set(q.choices).size, q.id).toBe(q.choices.length);
    }
    const scalene = questions.find((q) => q.id === 'mcq-scalene-anterior-action')!;
    expect(scalene.choices[scalene.correctIndex]).toBe('Laterally flexes the neck and assists inspiration.');
  });
});

describe('muscle profile lines (student report, 27 Nov 2026)', () => {
  it('does not repeat the insertion in the Action(s) line', async () => {
    const { muscleProfileLines } = await import('../facts');
    const odm = ALL_STRUCTURES.find((s) => s.id === 'opponens-digiti-minimi-foot')!;
    const action = muscleProfileLines(odm).find((l) => l.startsWith('Action(s):'));
    expect(action).toBe('Action(s): Flexes the little toe.');
  });
});

describe('attachment questions over things that are not ligaments (student report, 7 Dec 2026)', () => {
  it('asks the medial meniscus as a structure and the ACL as a ligament', async () => {
    const { attachmentsPrompt } = await import('../questionGenerators/ligamentClue');
    const byId = (id: string) => ALL_STRUCTURES.find((s) => s.id === id)!;
    expect(attachmentsPrompt(byId('medial-meniscus'))).toBe('What structure is this?');
    expect(attachmentsPrompt(byId('anterior-cruciate-ligament'))).toBe('What ligament is this?');
  });
});
