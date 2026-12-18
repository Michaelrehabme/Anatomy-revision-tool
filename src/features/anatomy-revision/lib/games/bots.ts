import type { Rng } from '../rng';
import type { Difficulty } from '../../types/structure';
import type { BotLevel } from './rules';

/**
 * Bots fill the empty seats while there are few players (owner, 18 Dec 2026).
 * Each is always labelled as a bot. How often a bot is right comes from its
 * level and the question's difficulty; how fast it answers is a spread, so
 * bots don't move in step.
 */
export interface Bot {
  id: string;
  name: string;
  level: BotLevel;
}

const BASE_ACCURACY: Record<BotLevel, number> = { novice: 0.55, intermediate: 0.72, master: 0.88 };
const DIFFICULTY_SHIFT: Record<Difficulty, number> = { easy: 0.08, medium: 0, hard: -0.12 };
/** Typical answer time as a share of the time allowed. */
const SPEED: Record<BotLevel, [number, number]> = { novice: [0.45, 0.9], intermediate: [0.3, 0.75], master: [0.18, 0.55] };

const NAMES = ['Femur', 'Patella', 'Scapula', 'Sacrum', 'Calcaneus', 'Humerus', 'Talus', 'Atlas', 'Ulna'];
const LEVEL_LABEL: Record<BotLevel, string> = { novice: 'Novice', intermediate: 'Intermediate', master: 'Master' };

export function makeBots(count: number, level: BotLevel, rng: Rng): Bot[] {
  const names = [...NAMES].sort(() => rng() - 0.5);
  return Array.from({ length: count }, (_, i) => ({ id: `bot-${i}`, name: `${names[i % names.length]} bot · ${LEVEL_LABEL[level]}`, level }));
}

export function botAccuracy(level: BotLevel, difficulty: Difficulty = 'medium'): number {
  return Math.min(0.97, Math.max(0.2, BASE_ACCURACY[level] + DIFFICULTY_SHIFT[difficulty]));
}

/** One bot's answer to one question: right or not, and after how many ms of `limitMs`. */
export function botAnswer(level: BotLevel, difficulty: Difficulty | undefined, limitMs: number, rng: Rng): { correct: boolean; ms: number } {
  const [lo, hi] = SPEED[level];
  return { correct: rng() < botAccuracy(level, difficulty), ms: Math.round(limitMs * (lo + (hi - lo) * rng())) };
}
