import type { AnatomyContent } from '../../hooks/useAnatomyContent';
import type { Area } from '../../types/region';
import type { GameSettings } from '../../lib/games/rules';
import type { GameAnswer } from '../../lib/games/recordAnswer';
import type { Standing } from './gameUi';

export interface GameResult {
  /** "You won", "2nd of 4" and so on. */
  headline: string;
  line: string;
  standings: Standing[];
  unit?: string;
  /** The standings are already in finishing order (Three Lives: who lasted longest). */
  keepOrder?: boolean;
  answered: number;
  correct: number;
}

export interface PlayProps {
  settings: GameSettings;
  content: AnatomyContent;
  /** The areas to draw from: the chosen ones the player may reach, or every one they may. */
  areas: Area[];
  entitledAreas: Area[];
  /** Feeds the player's reviews, as their "Count towards my reviews" setting allows. */
  onAnswer: (answer: GameAnswer, fast: boolean) => void;
  onFinish: (result: GameResult) => void;
  onQuit: () => void;
}

export function placeLine(rank: number, of: number): string {
  if (of <= 1) return 'Game over';
  if (rank === 1) return 'You won';
  const suffix = rank === 2 ? 'nd' : rank === 3 ? 'rd' : 'th';
  return `${rank}${suffix} of ${of}`;
}

/** 1-based rank of the player among `rows`, ties sharing the better place. */
export function rankOf(rows: Standing[]): number {
  const you = rows.find((r) => r.isYou);
  if (!you) return rows.length;
  return 1 + rows.filter((r) => !r.isYou && r.score > you.score).length;
}
