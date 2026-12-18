import type { Rng } from '../rng';
import type { Difficulty } from '../../types/structure';
import { LEVEL_ORDER, type BotChoice, type BotLevel } from './rules';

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

/** 0 for Beginner up to 4 for Master. */
export const levelIndex = (level: BotLevel): number => LEVEL_ORDER.indexOf(level);
const DIFFICULTY_SHIFT: Record<Difficulty, number> = { easy: 0.08, medium: 0, hard: -0.12 };
/** Average share of the timer a bot uses: 70% for Beginner, 5% less each level, 50% for Master. */
export const speedShare = (level: BotLevel): number => 0.7 - 0.05 * levelIndex(level);

const NAMES = ['Femur', 'Patella', 'Scapula', 'Sacrum', 'Calcaneus', 'Humerus', 'Talus', 'Atlas', 'Ulna'];
const LEVEL_LABEL: Record<BotLevel, string> = { beginner: 'Beginner', novice: 'Novice', intermediate: 'Intermediate', advanced: 'Advanced', master: 'Master' };

/** Mixed: levels spread evenly from Beginner to Master, then shuffled into the seats. */
export function makeBots(count: number, choice: BotChoice, rng: Rng): Bot[] {
  const names = [...NAMES].sort(() => rng() - 0.5);
  const levels: BotLevel[] =
    choice === 'mixed'
      ? Array.from({ length: count }, (_, i) => LEVEL_ORDER[count <= 1 ? 2 : Math.round((i * (LEVEL_ORDER.length - 1)) / (count - 1))]).sort(() => rng() - 0.5)
      : Array.from({ length: count }, () => choice);
  return levels.map((level, i) => ({ id: `bot-${i}`, name: `${names[i % names.length]} bot · ${LEVEL_LABEL[level]}`, level }));
}

/** 50% right for Beginner, 10% more each level, 90% for Master; easy questions a little more, hard ones less. */
export function botAccuracy(level: BotLevel, difficulty: Difficulty = 'medium'): number {
  return Math.min(0.97, Math.max(0.2, 0.5 + 0.1 * levelIndex(level) + DIFFICULTY_SHIFT[difficulty]));
}

/** One bot's answer to one question: right or not, and after how many ms of `limitMs` (its average share, give or take 15%). */
export function botAnswer(level: BotLevel, difficulty: Difficulty | undefined, limitMs: number, rng: Rng): { correct: boolean; ms: number } {
  const share = speedShare(level) + (rng() - 0.5) * 0.3;
  return { correct: rng() < botAccuracy(level, difficulty), ms: Math.round(limitMs * share) };
}
