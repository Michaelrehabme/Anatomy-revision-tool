/**
 * Clue Ladder's rounds (concepts doc, game 2): one muscle, its facts revealed
 * one at a time. Built from the OINA facts already in the app.
 */
import { isAnswerMatch } from '../lib/answerMatching';
import { structureNameVariants } from '../lib/nameVariants';
import { canonicalNerveNames } from '../lib/oinaValues';
import type { Rng } from '../lib/rng';
import { shuffle } from '../lib/rng';
import type { Area } from '../types/region';
import type { AnatomyStructure, MuscleStructure } from '../types/structure';
import { musclesIn } from './patella';
import { botAnswer, type BotLevel } from './bots';

export type ClueKind = 'origin' | 'insertion' | 'nerve' | 'action';
export const CLUE_LABELS: Record<ClueKind, string> = { origin: 'Origin', insertion: 'Insertion', nerve: 'Nerve supply', action: 'Action' };

export interface Clue {
  kind: ClueKind;
  text: string;
}

export interface ClueRound {
  structureId: string;
  name: string;
  accepted: string[];
  clues: Clue[];
  /** The muscle as the app knows it, to credit the answer. */
  muscle: MuscleStructure;
}

/** Clue order: 0 origin first, 1 action first, 2 mixed (catalog rule "order"). */
export function clueOrder(order: number, rng: Rng): ClueKind[] {
  if (order === 1) return ['action', 'nerve', 'insertion', 'origin'];
  if (order === 2) return shuffle<ClueKind>(['origin', 'insertion', 'nerve', 'action'], rng);
  return ['origin', 'insertion', 'nerve', 'action'];
}

function clueText(m: MuscleStructure, kind: ClueKind): string {
  switch (kind) {
    case 'origin':
      return m.origin.join('; ');
    case 'insertion':
      return m.insertion.join('; ');
    case 'nerve':
      return canonicalNerveNames(m.nerve).join(', ');
    case 'action':
      return m.actionText;
  }
}

/** Muscles with all four facts written, so every clue has something to show. */
export function clueCandidates(structures: readonly AnatomyStructure[], areas: readonly Area[]): MuscleStructure[] {
  return musclesIn(structures, areas).filter((m) => (['origin', 'insertion', 'nerve', 'action'] as ClueKind[]).every((k) => clueText(m, k).trim().length > 0));
}

export function buildClueRounds(structures: readonly AnatomyStructure[], areas: readonly Area[], rounds: number, order: number, rng: Rng): ClueRound[] {
  return shuffle(clueCandidates(structures, areas), rng)
    .slice(0, rounds)
    .map((m) => ({
      structureId: m.id,
      name: m.name,
      accepted: structureNameVariants(m.name, m.aliases),
      clues: clueOrder(order, rng).map((kind) => ({ kind, text: clueText(m, kind) })),
      muscle: m,
    }));
}

export function isClueGuessRight(round: Pick<ClueRound, 'accepted'>, text: string): boolean {
  return text.trim().length > 0 && isAnswerMatch(text, round.accepted);
}

/** Points for a right guess with `shown` clues showing: 4, 3, 2, 1. */
export function cluePoints(shown: number): number {
  return Math.max(1, 5 - shown);
}

/** How many clues a round has. */
export const CLUES_PER_ROUND = 4;

export interface BotCluePlan {
  /** The clue (1-4) the bot guesses on. */
  clue: number;
  correct: boolean;
}

/**
 * When a bot guesses and whether it's right. Its answer time, as a share of
 * the four clues, says which clue it guesses on, so better bots guess earlier;
 * a typed answer's chance decides whether the guess is right.
 */
export function botCluePlan(level: BotLevel, rng: Rng): BotCluePlan {
  const { correct, seconds } = botAnswer(level, 'typed', CLUES_PER_ROUND, rng);
  return { clue: Math.min(CLUES_PER_ROUND, Math.max(1, Math.floor(seconds) + 1)), correct };
}
