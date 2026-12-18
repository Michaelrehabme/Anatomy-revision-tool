import type { AnatomyStructure, MuscleStructure } from '../../types/structure';
import { areasOf } from '../../types/structure';
import type { Area } from '../../types/region';
import type { Rng } from '../rng';
import { shuffle } from '../rng';
import { canonicalNerveNames, humanizeActionTag } from '../oinaValues';
import { structureNameVariants } from '../nameVariants';

/**
 * Clue Ladder: one muscle's facts, one at a time. Built from the OINA facts the
 * app already has, so there is nothing new to write or check.
 */
export type ClueKind = 'origin' | 'insertion' | 'nerve' | 'action';

export interface Clue {
  kind: ClueKind;
  label: string;
  text: string;
}

export interface ClueRound {
  structureId: string;
  name: string;
  accepted: string[];
  clues: Clue[];
  difficulty: MuscleStructure['difficulty'];
}

const LABEL: Record<ClueKind, string> = { origin: 'Origin', insertion: 'Insertion', nerve: 'Nerve supply', action: 'Action' };
const ORDERS: Record<string, ClueKind[]> = { oina: ['origin', 'insertion', 'nerve', 'action'], aino: ['action', 'insertion', 'nerve', 'origin'] };

/** Points for a right guess on clue 1, 2, 3 or 4. */
export const CLUE_POINTS = [10, 7, 4, 2];

const isMuscle = (s: AnatomyStructure): s is MuscleStructure => s.category === 'muscle';

export function buildClueRounds(
  structures: readonly AnatomyStructure[],
  areas: readonly Area[],
  count: number,
  order: string,
  rng: Rng,
  difficulty?: MuscleStructure['difficulty'],
): ClueRound[] {
  const muscles = structures
    .filter(isMuscle)
    .filter((m) => areasOf(m).some((a) => areas.includes(a)))
    .filter((m) => !difficulty || m.difficulty === difficulty)
    .filter((m) => m.origin.length && m.insertion.length && m.nerve.length && m.actions.length);
  return shuffle(muscles, rng)
    .slice(0, count)
    .map((m) => {
      const kinds = ORDERS[order] ?? shuffle(['origin', 'insertion', 'nerve', 'action'] as ClueKind[], rng);
      const text: Record<ClueKind, string> = {
        origin: m.origin.join('; '),
        insertion: m.insertion.join('; '),
        nerve: canonicalNerveNames(m.nerve).join('; '),
        action: m.actions.map(humanizeActionTag).join('; '),
      };
      return {
        structureId: m.id,
        name: m.name,
        accepted: structureNameVariants(m.name, m.aliases),
        clues: kinds.map((k) => ({ kind: k, label: LABEL[k], text: text[k] })),
        difficulty: m.difficulty,
      };
    });
}
