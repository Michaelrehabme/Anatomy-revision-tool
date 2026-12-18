import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ALL_IMAGES, ALL_STRUCTURES } from '../../../data/seed';
import { anatomyContentFrom } from '../../../hooks/useAnatomyContent';
import { GAMES_BY_ID } from '../../../games/catalog';
import { defaultChoices } from '../../../games/settings';
import { SprintLane, sprintGain } from '../SprintLane';
import { GamesHub } from '../GamesHub';
import type { GameResult } from '../types';

const game = GAMES_BY_ID.get('sprint-lane')!;
const content = anatomyContentFrom(ALL_STRUCTURES, ALL_IMAGES);

describe('sprintGain', () => {
  it('gives nothing for a wrong answer and 2 to 4 m for a right one, more when faster', () => {
    expect(sprintGain(false, 15, 15)).toBe(0);
    expect(sprintGain(true, 0, 15)).toBe(2);
    expect(sprintGain(true, 15, 15)).toBe(4);
    expect(sprintGain(true, 7.5, 15)).toBe(3);
  });
});

describe('SprintLane', () => {
  afterEach(() => vi.useRealTimers());

  it('plays a short race to the end and ranks every player', () => {
    vi.useFakeTimers();
    const onFinish = vi.fn<(r: GameResult) => void>();
    const credit = vi.fn();
    const choices = { ...defaultChoices(game), areas: ['shoulder' as const], bots: 2, rules: { questions: 8, seconds: 10 } };
    render(
      <SprintLane game={game} choices={choices} content={content} entitledAreas={['shoulder']} compact={false} credit={credit} onFinish={onFinish} onQuit={() => {}} />,
    );
    for (let i = 0; i < 8; i++) {
      // Pick the first answer, then let the reveal run out.
      const first = screen.getAllByRole('button').find((b) => b.textContent?.startsWith('A'));
      if (first) fireEvent.click(first);
      act(() => {
        vi.advanceTimersByTime(12_000);
      });
    }
    expect(onFinish).toHaveBeenCalledTimes(1);
    const result = onFinish.mock.calls[0][0];
    expect(result.standings).toHaveLength(3);
    expect(result.standings.filter((s) => s.player.you)).toHaveLength(1);
    expect(result.answered).toBeGreaterThan(0);
    expect(credit).toHaveBeenCalledTimes(result.answered);
  });
});

describe('GamesHub', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('shows only Sprint Lane, coming soon, outside a preview build', () => {
    vi.stubEnv('DEV', false);
    vi.stubEnv('VITE_GAMES_PREVIEW', '');
    render(
      <MemoryRouter>
        <GamesHub compact={false} userId={null} onPlay={() => {}} />
      </MemoryRouter>,
    );
    expect(screen.getByText('Sprint Lane')).toBeInTheDocument();
    expect(screen.queryByText('Tap Rush')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Play/ })).not.toBeInTheDocument();
  });

  it('lists every game, playable, in a preview build', () => {
    vi.stubEnv('DEV', false);
    vi.stubEnv('VITE_GAMES_PREVIEW', 'all');
    render(
      <MemoryRouter>
        <GamesHub compact={false} userId={null} onPlay={() => {}} />
      </MemoryRouter>,
    );
    expect(screen.getAllByRole('button', { name: /^Play / })).toHaveLength(5);
  });

  it('gives a guest one game, no reviews setting, and our sign-up banner', () => {
    vi.stubEnv('DEV', false);
    vi.stubEnv('VITE_GAMES_PREVIEW', 'all');
    const signUp = vi.fn();
    render(
      <MemoryRouter>
        <GamesHub compact={false} userId={null} onPlay={() => {}} guest onSignUp={signUp} />
      </MemoryRouter>,
    );
    expect(screen.getAllByRole('button', { name: /^Play / })).toHaveLength(1);
    expect(screen.queryByText('Count towards my reviews')).not.toBeInTheDocument();
    screen.getByRole('button', { name: 'Make a free account' }).click();
    expect(signUp).toHaveBeenCalled();
  });
});
