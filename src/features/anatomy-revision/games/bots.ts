/**
 * Bots fill the empty seats while few people play (concepts doc, "Bots").
 * They are always named and labelled as bots.
 *
 * HOW A BOT ANSWERS. Each level has a base chance of being right and a range
 * of answer times. Typed answers and taps are harder than picking from four,
 * so the chance drops for those, as it does for students. When the app has
 * class-wide accuracy for a question (`studentAccuracy`, the share of
 * students who get it right), a bot's chance moves towards it: a bot then
 * misses what students usually miss. No such figure is collected yet, so
 * today the level and question kind decide.
 */
import type { Rng } from '../lib/rng';
import type { GameKind } from './catalog';

export type BotLevel = 'novice' | 'intermediate' | 'advanced' | 'master';
export const BOT_LEVELS: BotLevel[] = ['novice', 'intermediate', 'advanced', 'master'];
export const BOT_LEVEL_LABELS: Record<BotLevel, string> = {
  novice: 'Novice',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
  master: 'Master',
};

/** Base chance of a right answer, and answer time as a share of the time allowed. */
const PROFILE: Record<BotLevel, { accuracy: number; speed: [number, number] }> = {
  novice: { accuracy: 0.55, speed: [0.45, 0.9] },
  intermediate: { accuracy: 0.7, speed: [0.3, 0.75] },
  advanced: { accuracy: 0.8, speed: [0.22, 0.6] },
  master: { accuracy: 0.9, speed: [0.15, 0.45] },
};

const KIND_PENALTY: Record<GameKind, number> = { choice: 0, tap: 0.06, typed: 0.14 };

export const PIECES = ['femur', 'patella', 'scapula', 'humerus', 'talus', 'calcaneus', 'sacrum', 'atlas', 'vertebra', 'tibia'] as const;
export type PieceId = (typeof PIECES)[number];

export interface Player {
  id: string;
  name: string;
  you: boolean;
  piece: PieceId;
  level?: BotLevel;
}

/** You plus `count` bots at `level`, each with its own piece. */
export function makePlayers(count: number, level: BotLevel, yourPiece: PieceId = 'femur'): Player[] {
  const others = PIECES.filter((p) => p !== yourPiece);
  const label = BOT_LEVEL_LABELS[level];
  const bots: Player[] = Array.from({ length: count }, (_, i) => ({
    id: `bot-${i + 1}`,
    name: count > 1 ? `Bot · ${label} ${i + 1}` : `Bot · ${label}`,
    you: false,
    piece: others[i % others.length],
    level,
  }));
  return [{ id: 'you', name: 'You', you: true, piece: yourPiece }, ...bots];
}

/** A bot's chance of a right answer to one question. */
export function botAccuracy(level: BotLevel, kind: GameKind, studentAccuracy?: number): number {
  const base = PROFILE[level].accuracy - KIND_PENALTY[kind];
  const blended = studentAccuracy === undefined ? base : (base + studentAccuracy) / 2;
  return Math.min(0.97, Math.max(0.15, blended));
}

/** Whether a bot gets a question right, and how many seconds it takes. */
export function botAnswer(
  level: BotLevel,
  kind: GameKind,
  timeLimitSeconds: number,
  rng: Rng,
  studentAccuracy?: number,
): { correct: boolean; seconds: number } {
  const [lo, hi] = PROFILE[level].speed;
  const seconds = timeLimitSeconds * (lo + rng() * (hi - lo));
  return { correct: rng() < botAccuracy(level, kind, studentAccuracy), seconds };
}

/** Seconds a bot thinks before acting, in a game with no fixed time per question (Pass the Patella). */
export function botThinkSeconds(level: BotLevel, rng: Rng): number {
  const range: Record<BotLevel, [number, number]> = {
    novice: [2.5, 6],
    intermediate: [1.8, 4.5],
    advanced: [1.4, 3.6],
    master: [1.2, 3],
  };
  const [lo, hi] = range[level];
  return lo + rng() * (hi - lo);
}

/** Chance a bot knows an answer that fits a Pass the Patella prompt, and that it reaches for a rare one. */
export function botRecall(level: BotLevel): { know: number; rare: number } {
  return { novice: { know: 0.5, rare: 0.1 }, intermediate: { know: 0.72, rare: 0.3 }, advanced: { know: 0.82, rare: 0.42 }, master: { know: 0.9, rare: 0.55 } }[level];
}
