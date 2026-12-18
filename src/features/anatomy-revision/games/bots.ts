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

/**
 * Five levels, like a darts bot (owner, 18 Dec 2026): each one 10% more
 * accurate and 5% quicker than the one below, named as the app's own
 * mastery levels.
 */
export type BotLevel = 'beginner' | 'novice' | 'intermediate' | 'advanced' | 'master';
export const BOT_LEVELS: BotLevel[] = ['beginner', 'novice', 'intermediate', 'advanced', 'master'];
/** What a player picks: one level for every bot, or Mixed, a spread from Beginner to Master. */
export type BotChoice = BotLevel | 'mixed';
export const BOT_CHOICES: BotChoice[] = [...BOT_LEVELS, 'mixed'];
export const BOT_LEVEL_LABELS: Record<BotLevel, string> = {
  beginner: 'Beginner',
  novice: 'Novice',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
  master: 'Master',
};

export const BOT_CHOICE_LABELS: Record<BotChoice, string> = { ...BOT_LEVEL_LABELS, mixed: 'Mixed' };

/**
 * Chance of a right answer, and the average answer time as a share of the
 * time allowed: 50% right at 70% of the time for Beginner, up 10 points and
 * down 5 points a level, to 90% right at 50% for Master. Each answer time
 * varies by up to a fifth of the time allowed either side of the average.
 */
export const BOT_PROFILE: Record<BotLevel, { accuracy: number; time: number }> = {
  beginner: { accuracy: 0.5, time: 0.7 },
  novice: { accuracy: 0.6, time: 0.65 },
  intermediate: { accuracy: 0.7, time: 0.6 },
  advanced: { accuracy: 0.8, time: 0.55 },
  master: { accuracy: 0.9, time: 0.5 },
};
const SPREAD = 0.2;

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

/** The level of each of `count` bots: all the same, or for Mixed spread evenly from Beginner to Master. */
export function botLevels(count: number, choice: BotChoice): BotLevel[] {
  if (choice !== 'mixed') return Array.from({ length: count }, () => choice);
  if (count === 1) return ['intermediate'];
  return Array.from({ length: count }, (_, i) => BOT_LEVELS[Math.round((i * (BOT_LEVELS.length - 1)) / (count - 1))]);
}

/** You plus `count` bots at the chosen level, each with its own piece. Bots of the same level are numbered. */
export function makePlayers(count: number, choice: BotChoice, yourPiece: PieceId = 'femur'): Player[] {
  const others = PIECES.filter((p) => p !== yourPiece);
  const levels = botLevels(count, choice);
  const seen = new Map<BotLevel, number>();
  const bots: Player[] = levels.map((level, i) => {
    const same = levels.filter((l) => l === level).length;
    const nth = (seen.get(level) ?? 0) + 1;
    seen.set(level, nth);
    return {
      id: `bot-${i + 1}`,
      name: same > 1 ? `Bot · ${BOT_LEVEL_LABELS[level]} ${nth}` : `Bot · ${BOT_LEVEL_LABELS[level]}`,
      you: false,
      piece: others[i % others.length],
      level,
    };
  });
  return [{ id: 'you', name: 'You', you: true, piece: yourPiece }, ...bots];
}

/** A bot's chance of a right answer to one question. */
export function botAccuracy(level: BotLevel, kind: GameKind, studentAccuracy?: number): number {
  const base = BOT_PROFILE[level].accuracy - KIND_PENALTY[kind];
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
  const share = BOT_PROFILE[level].time + (rng() * 2 - 1) * SPREAD;
  const seconds = timeLimitSeconds * Math.min(0.98, Math.max(0.05, share));
  return { correct: rng() < botAccuracy(level, kind, studentAccuracy), seconds };
}

/** Seconds a bot thinks before acting, in a game with no fixed time per question (Pass the Patella): the same 5% steps, around 6 s. */
export function botThinkSeconds(level: BotLevel, rng: Rng): number {
  return 6 * BOT_PROFILE[level].time + (rng() * 2 - 1) * 1.2;
}

/** Chance a bot knows an answer that fits a Pass the Patella prompt (its accuracy), and that it reaches for a rare one. */
export function botRecall(level: BotLevel): { know: number; rare: number } {
  const rare: Record<BotLevel, number> = { beginner: 0.1, novice: 0.2, intermediate: 0.3, advanced: 0.42, master: 0.55 };
  return { know: BOT_PROFILE[level].accuracy, rare: rare[level] };
}
