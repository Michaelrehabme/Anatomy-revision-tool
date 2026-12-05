import { describe, expect, it } from 'vitest';
import { ALL_STRUCTURES } from '../../data/seed';
import { pickStructureDistractors } from '../distractors';
import { createRng } from '../rng';

describe('wrong answers come from the same body area first', () => {
  // Student report, 28 Nov 2026: "Trochlear Notch" (elbow) offered against
  // the talus on a picture of the foot, through the body-wide "joint" group.
  // The report's own choices were Navicular and Head of First Metatarsal, so
  // the session held few foot landmarks: a small pool is what lets a far
  // tier in.
  it('never offers an elbow landmark against the talus', () => {
    const byId = (id: string) => ALL_STRUCTURES.find((s) => s.id === id)!;
    const talus = byId('talus');
    const footLandmark = ALL_STRUCTURES.find(
      (s) => s.region === 'lower-leg-foot' && s.category === 'landmark' && !['talus', 'navicular'].includes(s.id) && !(s.groups ?? []).some((g) => g === 'foot' || g === 'joint'),
    )!;
    const pool = [talus, byId('navicular'), byId('trochlear-notch'), footLandmark, ...ALL_STRUCTURES.filter((s) => s.region === 'forearm-hand' && s.category === 'landmark')];
    for (let seed = 1; seed <= 200; seed++) {
      const picked = pickStructureDistractors(talus, pool, 2, createRng(seed));
      expect(picked.map((s) => s.region)).toEqual(['lower-leg-foot', 'lower-leg-foot']);
    }
  });
});
