/**
 * Three Lives' rules (concepts doc, game 4): a knockout. A wrong answer or
 * running out of time costs a life; questions step up a level every few
 * rounds, from Novice to Master; the last player standing wins.
 */
import type { GameKind } from './catalog';

export type LivesLevel = 'novice' | 'intermediate' | 'advanced' | 'master';

export interface LevelInfo {
  level: LivesLevel;
  label: string;
  /** What the level asks, for "Level: Intermediate, tap the picture". */
  asks: string;
  kind: GameKind;
  hints?: 'full' | 'none';
}

export const LIVES_LEVELS: LevelInfo[] = [
  { level: 'novice', label: 'Novice', asks: 'multiple choice', kind: 'choice' },
  { level: 'intermediate', label: 'Intermediate', asks: 'tap the picture', kind: 'tap' },
  { level: 'advanced', label: 'Advanced', asks: 'typed, with hints', kind: 'typed', hints: 'full' },
  { level: 'master', label: 'Master', asks: 'typed, no hints', kind: 'typed', hints: 'none' },
];

/** The most rounds a game runs; after this, players rank by lives left. */
export const MAX_ROUNDS = 40;

/** The levels a game can reach with these question kinds, in order. A level whose kind is off is skipped. */
export function levelsFor(kinds: readonly GameKind[]): LevelInfo[] {
  const on = LIVES_LEVELS.filter((l) => kinds.includes(l.kind));
  return on.length ? on : [LIVES_LEVELS[0]];
}

/** The level asked in round `round` (1-based): up one every `step` rounds, staying at the top. */
export function levelForRound(round: number, step: number, kinds: readonly GameKind[]): LevelInfo {
  const levels = levelsFor(kinds);
  const at = Math.floor((Math.max(1, round) - 1) / Math.max(1, step));
  return levels[Math.min(levels.length - 1, at)];
}

export interface LivesPlayer {
  id: string;
  lives: number;
  /** The round they went out in; undefined while still in. */
  outRound?: number;
}

/**
 * One round's result. Everyone still in who got it wrong loses a life. If that
 * would put every remaining player out at once, nobody loses one: the round is
 * replayed in effect, so the game never ends in a draw.
 */
export function applyRound(players: LivesPlayer[], wrong: ReadonlySet<string>, round: number): { players: LivesPlayer[]; lost: string[]; spared: boolean } {
  const alive = players.filter((p) => p.outRound === undefined);
  const lost = alive.filter((p) => wrong.has(p.id)).map((p) => p.id);
  const wouldSurvive = alive.filter((p) => !wrong.has(p.id) || p.lives > 1);
  if (alive.length > 0 && wouldSurvive.length === 0) return { players, lost: [], spared: true };
  const next = players.map((p) => {
    if (p.outRound !== undefined || !wrong.has(p.id)) return p;
    const lives = p.lives - 1;
    return lives <= 0 ? { ...p, lives: 0, outRound: round } : { ...p, lives };
  });
  return { players: next, lost, spared: false };
}

/** Whether the game is over: you are out, one or no player is left, or the round cap is reached. */
export function isOver(players: LivesPlayer[], youId: string, round: number): boolean {
  const you = players.find((p) => p.id === youId);
  if (!you || you.outRound !== undefined) return true;
  if (players.filter((p) => p.outRound === undefined).length <= 1) return true;
  return round >= MAX_ROUNDS;
}

/**
 * Final order, best first: players still in (more lives first), then by how
 * late they went out. Ties keep the given order, so pass you first to rank
 * you ahead of a bot level with you.
 */
export function rankLives<T extends LivesPlayer>(players: T[]): T[] {
  return players
    .map((p, i) => ({ p, i }))
    .sort((a, b) => {
      const aIn = a.p.outRound === undefined;
      const bIn = b.p.outRound === undefined;
      if (aIn !== bIn) return aIn ? -1 : 1;
      if (aIn) return b.p.lives - a.p.lives || a.i - b.i;
      return (b.p.outRound ?? 0) - (a.p.outRound ?? 0) || a.i - b.i;
    })
    .map(({ p }) => p);
}

/** Rounds a player survived: all rounds played if still in, else the rounds before the one they went out in. */
export function roundsSurvived(p: LivesPlayer, roundsPlayed: number): number {
  return p.outRound === undefined ? roundsPlayed : p.outRound - 1;
}
