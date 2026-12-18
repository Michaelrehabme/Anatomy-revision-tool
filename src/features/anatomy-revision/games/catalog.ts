/**
 * The games, and which of them a student can play (owner, 18 Dec 2026).
 *
 * All five are built so each can go out on its own release day: a game is
 * playable once its id is in RELEASED_GAMES. Until then the Games page shows
 * only the next one, marked "Coming soon", as it did before any were built.
 * Local builds, and preview builds made with VITE_GAMES_PREVIEW=all, can play
 * every game, so each can be tested before its release.
 *
 * Release order and working dates are in the concepts doc:
 * https://claude.ai/artifact/9vETfCex5fT9RwE3KHTG2K
 * Team Body is on hold (owner unsure, 18 Dec) and is not built.
 */
import type { Category } from '../types/structure';

export type GameId = 'sprint-lane' | 'pass-the-patella' | 'clue-ladder' | 'tap-rush' | 'three-lives';

/** The kinds of question a game can ask, mapped onto the app's own question types in games/pool.ts. */
export type GameKind = 'choice' | 'typed' | 'tap';

export const GAME_KIND_LABELS: Record<GameKind, string> = {
  choice: 'Multiple choice',
  typed: 'Typed answers',
  tap: 'Tap the picture',
};

/** One of a game's own rules, offered on its setup screen as a row of options. */
export interface GameRule {
  key: string;
  label: string;
  options: { value: number; label: string }[];
  default: number;
}

export interface GameInfo {
  id: GameId;
  name: string;
  /** One line under the name. */
  tagline: string;
  /** Two sentences on the card. */
  summary: string;
  /** The how-to, one step a line, shown before a player's first game and from "How to play". */
  howTo: string[];
  /** Question kinds the game can ask; the setup offers these. Empty: the game builds its own (muscle facts). */
  kinds: GameKind[];
  /** Which kinds are on by default. */
  defaultKinds: GameKind[];
  /** Structure types the game can draw on. */
  categories: Category[];
  /** Fewest and most bots, and the default. */
  bots: { min: number; max: number; default: number };
  rules: GameRule[];
  /** Answers only push reviews back, never forward: fast games, where a rushed wrong tap is no sign of forgetting. */
  pushOnly?: boolean;
}

const seconds = (values: number[]) => values.map((value) => ({ value, label: `${value} s` }));
const counts = (values: number[]) => values.map((value) => ({ value, label: String(value) }));

export const GAMES: GameInfo[] = [
  {
    id: 'sprint-lane',
    name: 'Sprint Lane',
    tagline: 'Solo against bots, or with your class',
    summary:
      'A race down your own lane. Each right answer moves you forward, and a quick right answer moves you further. First to the finish wins.',
    howTo: [
      'Everyone gets the same question at the same time.',
      'A right answer moves your piece forward. Answer quickly and it moves further.',
      'A wrong answer never moves you back.',
      'After the last question, whoever has run furthest wins.',
    ],
    kinds: ['choice', 'tap'],
    defaultKinds: ['choice'],
    categories: ['muscle', 'bone', 'landmark', 'ligament', 'joint'],
    bots: { min: 1, max: 7, default: 3 },
    rules: [
      { key: 'questions', label: 'Number of questions', options: counts([8, 12, 20]), default: 12 },
      { key: 'seconds', label: 'Time per question', options: seconds([10, 15, 20]), default: 15 },
    ],
  },
  {
    id: 'pass-the-patella',
    name: 'Pass the Patella',
    tagline: 'A hot-potato party game for 2 to 10',
    summary:
      'Name a muscle that fits the prompt before the patella pops, and pass it on. Rare answers leave the next player less time.',
    howTo: [
      'The patella goes round the circle. Whoever holds it names a muscle that fits the prompt and hasn’t been said yet.',
      'You can type at any time. Press Enter and your answer goes as soon as the patella reaches you.',
      'A wrong answer costs nothing: try another. Only running out of time costs a life, and then the patella skips to the next player.',
      'The fuse is hidden and keeps burning as the patella moves. A rare answer gives the next player less time and earns you a star. Three stars earn a life.',
      'The prompt changes when every answer is said, or after a set time. The last player left wins.',
    ],
    kinds: [],
    defaultKinds: [],
    categories: ['muscle'],
    bots: { min: 1, max: 9, default: 3 },
    rules: [
      { key: 'lives', label: 'Starting lives', options: counts([1, 2, 3, 4, 5]), default: 2 },
      { key: 'cap', label: 'Life cap', options: counts([1, 2, 3, 4, 5]), default: 3 },
      {
        key: 'fuse',
        label: 'Fuse length',
        options: [
          { value: 0, label: 'Short' },
          { value: 1, label: 'Normal' },
          { value: 2, label: 'Long' },
        ],
        default: 1,
      },
      { key: 'minTime', label: 'Least time when it reaches you', options: seconds([5, 8, 10]), default: 8 },
      { key: 'promptTime', label: 'New prompt after', options: seconds([45, 60, 90]), default: 60 },
    ],
  },
  {
    id: 'clue-ladder',
    name: 'Clue Ladder',
    tagline: 'Guess the muscle from as few clues as you can',
    summary:
      'A muscle’s facts are revealed one at a time. Guess early for more points, but a wrong guess locks you out of that muscle.',
    howTo: [
      'Each round is one muscle. Its clues appear one at a time: origin, insertion, nerve supply, then action.',
      'Type your guess whenever you think you know it. Spelling slips are forgiven, as in the rest of the app.',
      'Guess on the first clue for 4 points, the second for 3, then 2, then 1.',
      'A wrong guess locks you out until the next muscle, so be sure.',
    ],
    kinds: [],
    defaultKinds: [],
    categories: ['muscle'],
    bots: { min: 0, max: 7, default: 3 },
    rules: [
      { key: 'rounds', label: 'Muscles', options: counts([6, 8, 10]), default: 8 },
      { key: 'clueSeconds', label: 'Time per clue', options: seconds([8, 12, 20]), default: 12 },
      {
        key: 'order',
        label: 'Clue order',
        options: [
          { value: 0, label: 'Origin first' },
          { value: 1, label: 'Action first' },
          { value: 2, label: 'Mixed' },
        ],
        default: 0,
      },
    ],
  },
  {
    id: 'tap-rush',
    name: 'Tap Rush',
    tagline: 'Find it on the picture before time runs out',
    summary:
      'A structure is named and you tap it on the picture. Every right tap in a row raises your multiplier, and one miss resets it.',
    howTo: [
      'A structure is named. Tap it on the picture before the timer runs out.',
      'Each right tap in a row raises your multiplier, up to ×5. A miss or running out of time resets it.',
      'Faster taps score more.',
      'Turning and zooming work as usual. Misses here only ever push reviews back, never forward.',
    ],
    kinds: ['tap'],
    defaultKinds: ['tap'],
    categories: ['muscle', 'bone', 'landmark', 'ligament', 'joint'],
    bots: { min: 0, max: 7, default: 3 },
    rules: [
      { key: 'rounds', label: 'Rounds', options: counts([10, 15, 20]), default: 15 },
      { key: 'seconds', label: 'Time per tap', options: seconds([6, 8, 12]), default: 8 },
    ],
    pushOnly: true,
  },
  {
    id: 'three-lives',
    name: 'Three Lives',
    tagline: 'A knockout: last one standing wins',
    summary:
      'Everyone starts with lives and loses one for each wrong answer. Questions step up a level every few rounds, from Novice to Master.',
    howTo: [
      'Everyone answers the same question. A wrong answer, or running out of time, costs a life.',
      'Questions step up a level every few rounds: multiple choice, then tapping the picture, then typed answers with hints, then typed answers with none.',
      'Run out of lives and you’re out. The last player standing wins.',
      'Playing solo, you’ll see how far you’d get against a class.',
    ],
    kinds: ['choice', 'tap', 'typed'],
    defaultKinds: ['choice', 'tap', 'typed'],
    categories: ['muscle', 'bone', 'landmark', 'ligament', 'joint'],
    bots: { min: 1, max: 9, default: 5 },
    rules: [
      { key: 'lives', label: 'Lives', options: counts([1, 2, 3, 5]), default: 3 },
      { key: 'step', label: 'Level up every', options: counts([3, 5, 8]).map((o) => ({ ...o, label: `${o.value} rounds` })), default: 5 },
      { key: 'seconds', label: 'Time per question', options: seconds([15, 20, 30]), default: 20 },
    ],
  },
];

export const GAMES_BY_ID = new Map(GAMES.map((g) => [g.id, g]));

export function isGameId(value: string | undefined): value is GameId {
  return !!value && GAMES_BY_ID.has(value as GameId);
}

/**
 * Games out for everyone, in release order. Add one id per release day
 * (concepts doc, "Release plan"): Sprint Lane, Pass the Patella, Clue Ladder,
 * Tap Rush, Three Lives.
 */
export const RELEASED_GAMES: readonly GameId[] = [];

/** The planned release order: the next unreleased one is what the Games page shows as coming soon. */
export const RELEASE_ORDER: readonly GameId[] = ['sprint-lane', 'pass-the-patella', 'clue-ladder', 'tap-rush', 'three-lives'];

/**
 * Guests, people with no account yet, may play ONE game: the newest released
 * one (owner, 18 Dec 2026). It is a taster that leads to an account: one
 * region, nothing saved, and an invitation to make an account at the end.
 * Preview builds give guests the first game in the release order.
 */
export function guestGame(released: readonly GameId[] = RELEASED_GAMES, preview = gamesPreview()): GameId | null {
  const out = RELEASE_ORDER.filter((id) => released.includes(id));
  if (out.length) return out[out.length - 1];
  return preview ? RELEASE_ORDER[0] : null;
}

/** The one region a guest's game asks about, unless they already picked their free region on this device. */
export const GUEST_AREA = 'shoulder' as const;

/**
 * Whether to treat this person as a guest on the Games pages. Local builds
 * can try it with ?guest=1 on any Games address (?guest=0 to stop), since a
 * local build has no accounts.
 */
export function gamesGuest(isGuest: boolean): boolean {
  if (isGuest) return true;
  if (!import.meta.env.DEV || typeof window === 'undefined') return false;
  const q = new URLSearchParams(window.location.search).get('guest');
  if (q === '1') sessionStorage.setItem('games-guest', '1');
  if (q === '0') sessionStorage.removeItem('games-guest');
  return sessionStorage.getItem('games-guest') === '1';
}

/** Every game playable: local development, and preview builds made with VITE_GAMES_PREVIEW=all. */
export function gamesPreview(env: { DEV?: boolean; VITE_GAMES_PREVIEW?: string } = import.meta.env): boolean {
  return env.DEV === true || env.VITE_GAMES_PREVIEW === 'all';
}

export function isPlayable(id: GameId, released: readonly GameId[] = RELEASED_GAMES, preview = gamesPreview()): boolean {
  return preview || released.includes(id);
}

/**
 * What the Games page lists: every released game, then the next one coming.
 * In a preview build, every game.
 */
export function listedGames(released: readonly GameId[] = RELEASED_GAMES, preview = gamesPreview()): { game: GameInfo; playable: boolean }[] {
  if (preview) return GAMES.map((game) => ({ game, playable: true }));
  const out = RELEASE_ORDER.filter((id) => released.includes(id)).map((id) => ({ game: GAMES_BY_ID.get(id)!, playable: true }));
  const next = RELEASE_ORDER.find((id) => !released.includes(id));
  if (next) out.push({ game: GAMES_BY_ID.get(next)!, playable: false });
  return out;
}
