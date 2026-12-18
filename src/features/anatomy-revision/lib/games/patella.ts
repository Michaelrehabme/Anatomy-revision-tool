import { areasOf, type AnatomyStructure, type MuscleStructure } from '../../types/structure';
import type { Area } from '../../types/region';
import { canonicalNerveNames, humanizeActionTag } from '../oinaValues';
import { structureNameVariants } from '../nameVariants';
import { isAnswerMatch, normalize } from '../answerMatching';


/**
 * Pass the Patella's prompts, built from the muscles' own nerve and action
 * facts so every prompt has a checked set of right answers.
 *
 * Owner's rule (18 Dec 2026): a prompt needs at least one answer per player,
 * and at least two with two players. "Rare" answers (hard muscles) give the
 * next player less time and earn a star.
 */
export interface PatellaAnswer {
  structureId: string;
  name: string;
  accepted: string[];
  rare: boolean;
}

export interface PatellaPrompt {
  id: string;
  text: string;
  answers: PatellaAnswer[];
}

const isMuscle = (s: AnatomyStructure): s is MuscleStructure => s.category === 'muscle';

export function buildPatellaPrompts(structures: readonly AnatomyStructure[], areas: readonly Area[], players: number): PatellaPrompt[] {
  const muscles = structures.filter(isMuscle).filter((m) => areasOf(m).some((a) => areas.includes(a)));
  const byKey = new Map<string, { text: string; muscles: Map<string, MuscleStructure> }>();
  const add = (key: string, text: string, m: MuscleStructure) => {
    const entry = byKey.get(key) ?? { text, muscles: new Map() };
    entry.muscles.set(m.id, m);
    byKey.set(key, entry);
  };
  for (const m of muscles) {
    for (const nerve of canonicalNerveNames(m.nerve)) add(`nerve:${nerve.toLowerCase()}`, `Supplied by the ${nerve}`, m);
    for (const action of m.actions) add(`action:${action.toLowerCase()}`, `Does this: ${humanizeActionTag(action)}`, m);
  }
  const need = Math.max(2, players);
  const prompts: PatellaPrompt[] = [];
  for (const [key, entry] of byKey) {
    if (entry.muscles.size < need) continue;
    prompts.push({
      id: key,
      text: entry.text,
      answers: [...entry.muscles.values()].map((m) => ({
        structureId: m.id,
        name: m.name,
        accepted: structureNameVariants(m.name, m.aliases),
        rare: m.difficulty === 'hard',
      })),
    });
  }
  return prompts;
}

/**
 * Which answer a typed guess names, if any: an exact match first, so a close
 * spelling of one muscle can't be read as its neighbour, then the app's usual
 * spelling grace (lib/answerMatching.ts).
 */
export function matchPatellaAnswer(input: string, answers: readonly PatellaAnswer[]): PatellaAnswer | null {
  const typed = normalize(input);
  if (!typed) return null;
  const exact = answers.find((a) => a.accepted.some((v) => normalize(v) === typed));
  if (exact) return exact;
  return answers.find((a) => isAnswerMatch(input, a.accepted)) ?? null;
}

/** The fuse range in seconds for each setting. */
export const FUSE_RANGE: Record<string, [number, number]> = { short: [6, 15], normal: [10, 30], long: [20, 45] };
