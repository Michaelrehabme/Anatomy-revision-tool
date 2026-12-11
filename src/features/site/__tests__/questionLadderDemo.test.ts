import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import musclesRaw from '../../anatomy-revision/data/source/muscles.raw.json';
import { MUSCLE_PLATES } from '../../anatomy-revision/data/seed/musclePlates.generated';
import { MUSCLE_HOTSPOT_SETS } from '../../anatomy-revision/data/seed/hotspots.muscles.index.generated';
import { LANDMARK_HOTSPOTS } from '../../anatomy-revision/data/seed/hotspots.landmarks.generated';
import { LANDMARK_STRUCTURES } from '../../anatomy-revision/data/seed/structures.landmarks.seed';
import {
  DEMO_CONTEXT,
  DEMO_HIGHLIGHT,
  DEMO_HOTSPOT_KEY,
  DEMO_LANDMARK,
  DEMO_LANDMARK_KEY,
  DEMO_LANDMARK_PLATE,
  DEMO_MUSCLE,
  DEMO_NAME_OPTIONS,
  DEMO_NERVE_ANSWER,
  DEMO_NERVE_OPTIONS,
} from '../components/QuestionLadderDemo';

// The home page's question demo names its pictures and facts by hand so it
// does not load the content. These keep it in step with the app: a re-render,
// a dropped plate or a content correction fails here first.
const PUBLIC = join(process.cwd(), 'public');

type RawMuscle = {
  id: string;
  origin: string[];
  insertion: string[];
  nerve: { name: string; roots: string[] }[];
  actionText: string;
};
const raw = ((Array.isArray(musclesRaw) ? musclesRaw : (musclesRaw as { muscles: RawMuscle[] }).muscles) as RawMuscle[]).find(
  (m) => m.id === DEMO_MUSCLE.id,
)!;

describe('the home page question demo', () => {
  it('uses plates that are published', () => {
    for (const src of [DEMO_HIGHLIGHT, DEMO_CONTEXT, DEMO_LANDMARK_PLATE]) expect(existsSync(`${PUBLIC}${src}`)).toBe(true);
  });

  it('opens on the muscle’s own card angle', () => {
    const primary = MUSCLE_PLATES.find((p) => p.structureId === DEMO_MUSCLE.id && p.primary);
    expect(primary?.angle).toBe(DEMO_MUSCLE.angle);
  });

  it('has the app’s outline for the muscle on its locate picture', async () => {
    let found = false;
    for (const load of Object.values(MUSCLE_HOTSPOT_SETS)) {
      const part = await load();
      if (part[DEMO_HOTSPOT_KEY]?.some((h) => h.structureId === DEMO_MUSCLE.id)) found = true;
    }
    expect(found).toBe(true);
  });

  it('has the app’s outline for the landmark', () => {
    expect(LANDMARK_HOTSPOTS[DEMO_LANDMARK_KEY]?.some((h) => h.structureId === DEMO_LANDMARK.id)).toBe(true);
    expect(LANDMARK_STRUCTURES.some((s) => s.id === DEMO_LANDMARK.id)).toBe(true);
  });

  it('states the muscle’s facts as the content does', () => {
    expect(DEMO_MUSCLE.insertion).toBe(raw.insertion.join(', '));
    for (const part of raw.origin) expect(DEMO_MUSCLE.origin.toLowerCase()).toContain(part.toLowerCase());
    expect(DEMO_MUSCLE.nerve).toBe(`${raw.nerve[0].name} (${raw.nerve[0].roots.join(', ')})`);
    expect(DEMO_MUSCLE.action).toBe(raw.actionText);
    expect(DEMO_NERVE_ANSWER).toBe(raw.nerve[0].name);
    expect(DEMO_NERVE_OPTIONS).toContain(DEMO_NERVE_ANSWER);
    expect(DEMO_NAME_OPTIONS).toContain(DEMO_MUSCLE.name);
  });
});
