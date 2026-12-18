import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ALL_IMAGES, ALL_STRUCTURES } from '../../../data/seed';
import { anatomyContentFrom } from '../../../hooks/useAnatomyContent';
import { GAMES_BY_ID } from '../../../games/catalog';
import { defaultChoices } from '../../../games/settings';
import { ClueLadder } from '../ClueLadder';
import type { GameResult } from '../types';

const game = GAMES_BY_ID.get('clue-ladder')!;
const content = anatomyContentFrom(ALL_STRUCTURES, ALL_IMAGES);

describe('ClueLadder', () => {
  afterEach(() => vi.useRealTimers());

  it('locks you out after a wrong guess, reveals clues on the clock, and finishes', () => {
    vi.useFakeTimers();
    const onFinish = vi.fn<(r: GameResult) => void>();
    const credit = vi.fn();
    const choices = { ...defaultChoices(game), areas: ['hip' as const], bots: 2, rules: { rounds: 6, clueSeconds: 8, order: 0 } };
    render(<ClueLadder game={game} choices={choices} content={content} entitledAreas={['hip']} compact={false} credit={credit} onFinish={onFinish} onQuit={() => {}} />);

    expect(screen.getByText('Worth 4')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: 'zzzz' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guess' }));
    expect(screen.getByRole('status')).toHaveTextContent('Locked out');
    expect(credit).toHaveBeenCalledWith(expect.objectContaining({ type: 'identify-typed', promptKind: 'identify' }), false, expect.anything());

    act(() => {
      vi.advanceTimersByTime(8_100);
    });
    expect(screen.queryByText('Worth 3')).toBeInTheDocument();

    for (let i = 0; i < 80 && onFinish.mock.calls.length === 0; i++) {
      act(() => {
        vi.advanceTimersByTime(3_000);
      });
    }
    expect(onFinish).toHaveBeenCalledTimes(1);
    const result = onFinish.mock.calls[0][0];
    expect(result.standings).toHaveLength(3);
    expect(result.missed).toHaveLength(1);
    expect(result.answered).toBe(1);
  });
});
