/**
 * Tap Rush's scoring (concepts doc, game 3): each right tap in a row raises
 * the multiplier, up to ×5; a miss or running out of time resets it to ×1.
 * A right tap scores 100, plus up to 100 more for speed, times the multiplier
 * it was made at.
 */
export const TAP_BASE = 100;
export const TAP_SPEED_BONUS = 100;
export const MAX_MULTIPLIER = 5;

export interface RushState {
  score: number;
  /** The multiplier the next right tap scores at. */
  multiplier: number;
  /** Right taps in a row. */
  streak: number;
}

export const RUSH_START: RushState = { score: 0, multiplier: 1, streak: 0 };

/** Points for one right tap made with `secondsLeft` of `total` to spare, at `multiplier`. */
export function tapPoints(secondsLeft: number, total: number, multiplier: number): number {
  const share = total > 0 ? Math.max(0, Math.min(1, secondsLeft / total)) : 0;
  return Math.round((TAP_BASE + share * TAP_SPEED_BONUS) * multiplier);
}

/** The state after one tap: right (with time left) or a miss / time out. Returns the points it earned too. */
export function applyTap(state: RushState, correct: boolean, secondsLeft: number, total: number): { state: RushState; points: number } {
  if (!correct) return { state: { score: state.score, multiplier: 1, streak: 0 }, points: 0 };
  const points = tapPoints(secondsLeft, total, state.multiplier);
  const streak = state.streak + 1;
  return {
    state: { score: state.score + points, streak, multiplier: Math.min(MAX_MULTIPLIER, state.multiplier + 1) },
    points,
  };
}
