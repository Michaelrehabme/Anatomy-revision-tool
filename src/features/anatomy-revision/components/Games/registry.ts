import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import type { AnatomyContent } from '../../hooks/useAnatomyContent';
import { GAMES_BY_ID, type GameId } from '../../games/catalog';
import { clueCandidates } from '../../games/clues';
import { buildPatellaPrompts, minAnswersFor } from '../../games/patella';
import { poolSize } from '../../games/pool';
import { gameAreas, ruleValue, type GameChoices } from '../../games/settings';
import type { Area } from '../../types/region';
import type { GamePlayProps } from './types';

/** Whether the setup's choices give the game enough to ask, for the setup screen. */
export interface Availability {
  have: number;
  need: number;
  /** What is being counted: "questions", "prompts", "muscles". */
  noun: string;
}

type Content = Pick<AnatomyContent, 'structures' | 'images' | 'sources' | 'structuresById'>;

export interface GameModule {
  Play: LazyExoticComponent<ComponentType<GamePlayProps>>;
  available: (content: Content, choices: GameChoices, entitledAreas: readonly Area[]) => Availability;
}

/** Each game's screen loads only when it is played, so the games add nothing to the app's first load. */
const kindPool = (id: GameId, need: (c: GameChoices) => number) => (content: Content, choices: GameChoices, entitled: readonly Area[]): Availability => {
  const game = GAMES_BY_ID.get(id)!;
  const have = poolSize(content, {
    kinds: choices.kinds,
    areas: gameAreas(choices.areas, entitled),
    categories: choices.categories,
    allowedCategories: game.categories,
    entitledAreas: entitled,
  });
  return { have, need: need(choices), noun: 'questions' };
};

export const GAME_MODULES: Record<GameId, GameModule> = {
  'sprint-lane': {
    Play: lazy(() => import('./SprintLane').then((m) => ({ default: m.SprintLane }))),
    available: kindPool('sprint-lane', (c) => ruleValue(GAMES_BY_ID.get('sprint-lane')!, c, 'questions')),
  },
  'pass-the-patella': {
    Play: lazy(() => import('./PassThePatella').then((m) => ({ default: m.PassThePatella }))),
    available: (content, choices, entitled) => ({
      have: buildPatellaPrompts(content.structures, gameAreas(choices.areas, entitled), minAnswersFor(choices.bots + 1)).length,
      need: 3,
      noun: 'prompts',
    }),
  },
  'clue-ladder': {
    Play: lazy(() => import('./ClueLadder').then((m) => ({ default: m.ClueLadder }))),
    available: (content, choices, entitled) => ({
      have: clueCandidates(content.structures, gameAreas(choices.areas, entitled)).length,
      need: ruleValue(GAMES_BY_ID.get('clue-ladder')!, choices, 'rounds'),
      noun: 'muscles',
    }),
  },
  'tap-rush': {
    Play: lazy(() => import('./TapRush').then((m) => ({ default: m.TapRush }))),
    available: kindPool('tap-rush', (c) => ruleValue(GAMES_BY_ID.get('tap-rush')!, c, 'rounds')),
  },
  'three-lives': {
    Play: lazy(() => import('./ThreeLives').then((m) => ({ default: m.ThreeLives }))),
    available: kindPool('three-lives', () => 12),
  },
};
