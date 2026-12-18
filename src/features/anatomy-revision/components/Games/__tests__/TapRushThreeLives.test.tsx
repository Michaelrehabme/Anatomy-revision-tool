import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ALL_IMAGES, ALL_STRUCTURES } from '../../../data/seed';
import { anatomyContentFrom } from '../../../hooks/useAnatomyContent';
import { GAMES_BY_ID } from '../../../games/catalog';
import { defaultChoices } from '../../../games/settings';
import { ThreeLives } from '../ThreeLives';
import { TapRush } from '../TapRush';

const content = anatomyContentFrom(ALL_STRUCTURES, ALL_IMAGES);

describe('Three Lives', () => {
  it('opens on Novice, shows every player with their lives, and marks an answer', () => {
    const game = GAMES_BY_ID.get('three-lives')!;
    const choices = { ...defaultChoices(game), kinds: ['choice' as const], bots: 3 };
    const credit = vi.fn();
    render(
      <ThreeLives game={game} choices={choices} content={content} entitledAreas={['shoulder']} compact={false} credit={credit} onFinish={vi.fn()} onQuit={vi.fn()} />,
    );
    expect(screen.getByText('Novice, multiple choice')).toBeInTheDocument();
    expect(screen.getByText('You: 3 lives')).toBeInTheDocument();
    expect(screen.getAllByText(/^Bot · Intermediate \d: 3 lives$/)).toHaveLength(3);
    const choice = screen.getAllByRole('button').find((b) => /^A/.test(b.textContent ?? ''))!;
    fireEvent.click(choice);
    expect(credit).toHaveBeenCalledTimes(1);
    expect(screen.getAllByRole('status').some((s) => /Right\.|Not this time|nobody loses/.test(s.textContent ?? ''))).toBe(true);
  });
});

describe('Tap Rush', () => {
  it('names a structure to tap and starts at ×1', () => {
    const game = GAMES_BY_ID.get('tap-rush')!;
    render(
      <TapRush game={game} choices={defaultChoices(game)} content={content} entitledAreas={['shoulder']} compact credit={vi.fn()} onFinish={vi.fn()} onQuit={vi.fn()} />,
    );
    expect(screen.getByText('×1')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2 }).textContent).toMatch(/^Tap the /);
    expect(screen.getByRole('list', { name: 'Scores' })).toBeInTheDocument();
  });
});
