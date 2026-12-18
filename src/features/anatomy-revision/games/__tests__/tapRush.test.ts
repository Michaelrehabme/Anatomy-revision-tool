import { describe, expect, it } from 'vitest';
import { MAX_MULTIPLIER, RUSH_START, applyTap, tapPoints } from '../tapRush';

describe('Tap Rush scoring', () => {
  it('scores 100 plus up to 100 for speed, times the multiplier', () => {
    expect(tapPoints(0, 8, 1)).toBe(100);
    expect(tapPoints(8, 8, 1)).toBe(200);
    expect(tapPoints(4, 8, 1)).toBe(150);
    expect(tapPoints(4, 8, 3)).toBe(450);
    expect(tapPoints(20, 8, 1)).toBe(200);
  });

  it('raises the multiplier by one per right tap in a row, up to ×5', () => {
    let state = RUSH_START;
    const seen: number[] = [];
    for (let i = 0; i < 7; i++) {
      seen.push(state.multiplier);
      state = applyTap(state, true, 0, 8).state;
    }
    expect(seen).toEqual([1, 2, 3, 4, 5, 5, 5]);
    expect(state.multiplier).toBe(MAX_MULTIPLIER);
    expect(state.streak).toBe(7);
  });

  it('a miss or time out resets the multiplier and streak but keeps the score', () => {
    let state = applyTap(RUSH_START, true, 0, 8).state;
    state = applyTap(state, true, 0, 8).state;
    const { state: after, points } = applyTap(state, false, 5, 8);
    expect(points).toBe(0);
    expect(after).toEqual({ score: state.score, multiplier: 1, streak: 0 });
  });

  it('the tap scores at the multiplier it was made at', () => {
    const first = applyTap(RUSH_START, true, 0, 8);
    expect(first.points).toBe(100);
    const second = applyTap(first.state, true, 0, 8);
    expect(second.points).toBe(200);
    expect(second.state.score).toBe(300);
  });
});
