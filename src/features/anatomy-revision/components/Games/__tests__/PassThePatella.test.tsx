import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ALL_IMAGES, ALL_STRUCTURES } from '../../../data/seed';
import { anatomyContentFrom } from '../../../hooks/useAnatomyContent';
import { GAMES_BY_ID } from '../../../games/catalog';
import { defaultChoices } from '../../../games/settings';
import { PassThePatella } from '../PassThePatella';
import type { GameResult } from '../types';

const game = GAMES_BY_ID.get('pass-the-patella')!;
const content = anatomyContentFrom(ALL_STRUCTURES, ALL_IMAGES);

describe('PassThePatella', () => {
  afterEach(() => vi.useRealTimers());

  it('takes no life for a wrong answer, and plays on to a finish with standings', () => {
    vi.useFakeTimers();
    const onFinish = vi.fn<(r: GameResult) => void>();
    const choices = { ...defaultChoices(game), areas: ['hip' as const], bots: 2, rules: { lives: 1, cap: 3, fuse: 0, minTime: 5, promptTime: 60 } };
    render(<PassThePatella game={game} choices={choices} content={content} entitledAreas={['hip']} compact={false} credit={vi.fn()} onFinish={onFinish} onQuit={() => {}} />);

    expect(screen.getByText(/^Name a muscle/)).toBeInTheDocument();
    // You hold the patella first.
    fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: 'not a muscle at all' } });
    fireEvent.click(screen.getByRole('button', { name: 'Pass' }));
    expect(screen.getByRole('status')).toHaveTextContent('No life lost');
    expect(screen.getAllByText('1 life').length).toBe(3);

    // Nobody answers in time often enough; with one life each the game ends.
    for (let i = 0; i < 40 && onFinish.mock.calls.length === 0; i++) {
      act(() => {
        vi.advanceTimersByTime(2_000);
      });
    }
    expect(onFinish).toHaveBeenCalledTimes(1);
    const result = onFinish.mock.calls[0][0];
    expect(result.standings).toHaveLength(3);
    expect(result.unit).toBe('answers');
    expect(result.answered).toBe(1);
  });
});
