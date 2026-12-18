import type { Area } from '../../types/region';
import type { Category, Difficulty } from '../../types/structure';
import type { GameId } from './catalog';

/**
 * Everything a player can personalise (owner, 18 Dec 2026: "we want to make
 * all games personalisable"): what to revise, the same choices as Custom
 * session; each game's own rules; and the bots. Saved per account on this
 * device, per game, as the Custom session setup is (lib/customSetup.ts).
 */
/**
 * Darts-bot style levels (owner, 18 Dec 2026): each step up is 10% more often
 * right and answers 5% of the timer sooner (lib/games/bots.ts). Uses the app's
 * own level names. 'mixed' gives each bot a different level.
 */
export type BotLevel = 'beginner' | 'novice' | 'intermediate' | 'advanced' | 'master';
export type BotChoice = BotLevel | 'mixed';
export const LEVEL_ORDER: readonly BotLevel[] = ['beginner', 'novice', 'intermediate', 'advanced', 'master'];

export interface GameFilters {
  /** Empty = every area the player may reach. */
  areas: Area[];
  /** Empty = every kind the game can ask about. */
  categories: Category[];
  /** Undefined = every difficulty. */
  difficulty?: Difficulty;
}

export interface RuleOption {
  value: number | string;
  label: string;
}

export interface RuleDef {
  key: string;
  label: string;
  options: RuleOption[];
  /** The value of the default option. */
  initial: number | string;
}

const opts = (values: (number | string)[], suffix = ''): RuleOption[] => values.map((v) => ({ value: v, label: `${v}${suffix}` }));

export const BOT_LEVELS: { value: BotChoice; label: string; detail: string }[] = [
  { value: 'beginner', label: 'Beginner', detail: 'Right 50% of the time' },
  { value: 'novice', label: 'Novice', detail: 'Right 60% of the time' },
  { value: 'intermediate', label: 'Intermediate', detail: 'Right 70% of the time' },
  { value: 'advanced', label: 'Advanced', detail: 'Right 80% of the time' },
  { value: 'master', label: 'Master', detail: 'Right 90% of the time' },
  { value: 'mixed', label: 'Mixed', detail: 'Every bot a different level' },
];

/** The rules each game offers, in the order the setup screen shows them. */
export const GAME_RULES: Record<GameId, RuleDef[]> = {
  sprint: [
    { key: 'lane', label: 'Lane length', options: opts([8, 12, 16], ' questions'), initial: 12 },
    { key: 'seconds', label: 'Time per question', options: opts([10, 15, 20, 30], ' s'), initial: 15 },
    { key: 'speedBonus', label: 'Speed bonus', options: [{ value: 'on', label: 'On' }, { value: 'off', label: 'Off' }], initial: 'on' },
  ],
  patella: [
    { key: 'lives', label: 'Starting lives', options: opts([1, 2, 3, 4, 5]), initial: 2 },
    { key: 'lifeCap', label: 'Life cap', options: opts([1, 2, 3, 4, 5]), initial: 3 },
    {
      key: 'fuse',
      label: 'Fuse',
      options: [
        { value: 'short', label: 'Short (6–15 s)' },
        { value: 'normal', label: 'Normal (10–30 s)' },
        { value: 'long', label: 'Long (20–45 s)' },
      ],
      initial: 'normal',
    },
    { key: 'minTime', label: 'Least time when it reaches you', options: opts([5, 8, 10], ' s'), initial: 8 },
    { key: 'promptTime', label: 'New prompt after', options: opts([45, 60, 90], ' s'), initial: 60 },
  ],
  clue: [
    { key: 'rounds', label: 'Muscles per game', options: opts([5, 8, 12]), initial: 8 },
    {
      key: 'order',
      label: 'Clue order',
      options: [
        { value: 'oina', label: 'Origin first' },
        { value: 'aino', label: 'Action first' },
        { value: 'random', label: 'Mixed' },
      ],
      initial: 'oina',
    },
    { key: 'clueSeconds', label: 'Seconds per clue', options: opts([8, 10, 15, 20], ' s'), initial: 10 },
  ],
  tap: [
    { key: 'rounds', label: 'Rounds', options: opts([10, 15, 20]), initial: 15 },
    { key: 'seconds', label: 'Time per tap', options: opts([6, 8, 12, 20], ' s'), initial: 12 },
    {
      key: 'target',
      label: 'Target size',
      options: [
        { value: 'normal', label: 'Normal' },
        { value: 'generous', label: 'Generous' },
      ],
      initial: 'normal',
    },
  ],
  lives: [
    { key: 'lives', label: 'Lives', options: opts([1, 2, 3, 4, 5]), initial: 3 },
    { key: 'stepEvery', label: 'Harder every', options: opts([3, 5, 8], ' rounds'), initial: 5 },
    { key: 'seconds', label: 'Time per question', options: opts([15, 20, 30], ' s'), initial: 20 },
  ],
};

/** Which kinds of structure a game can ask about at all, for the filter chips. */
export const GAME_CATEGORIES: Record<GameId, Category[]> = {
  sprint: ['muscle', 'bone', 'landmark', 'joint', 'ligament'],
  patella: ['muscle'],
  clue: ['muscle'],
  tap: ['muscle', 'bone', 'landmark', 'joint', 'ligament'],
  lives: ['muscle', 'bone', 'landmark', 'joint', 'ligament'],
};

/** Players in Pass the Patella includes you; the other games count bots. */
export const BOT_COUNT_OPTIONS: Record<GameId, number[]> = {
  sprint: [1, 2, 3, 4, 5],
  patella: [1, 2, 3, 4, 5, 7, 9],
  clue: [0, 1, 2, 3, 4, 5],
  tap: [0, 1, 2, 3, 4, 5],
  lives: [0, 1, 2, 3, 4, 5],
};

export interface GameSettings {
  filters: GameFilters;
  rules: Record<string, number | string>;
  bots: number;
  botLevel: BotChoice;
}

export function defaultSettings(id: GameId): GameSettings {
  return {
    filters: { areas: [], categories: [] },
    rules: Object.fromEntries(GAME_RULES[id].map((r) => [r.key, r.initial])),
    bots: 3,
    botLevel: 'intermediate',
  };
}

/** A rule's value, falling back to its default when a saved one is no longer offered. */
export function ruleValue(settings: GameSettings, id: GameId, key: string): number | string {
  const def = GAME_RULES[id].find((r) => r.key === key);
  if (!def) throw new Error(`No rule ${key} for ${id}`);
  const saved = settings.rules[key];
  return def.options.some((o) => o.value === saved) ? saved : def.initial;
}

/**
 * Whether game answers move the player's reviews (owner, 18 Dec 2026). One
 * setting for every game, at the top of Games.
 *   both  a right answer pushes the question back, a wrong one brings it forward
 *   back  right answers push back; wrong ones are not recorded
 *   off   games never touch the reviews
 */
export type ReviewsMode = 'both' | 'back' | 'off';

const KEY = 'anatomy-revision:v1:games:';
const store = (): Storage | null => (typeof localStorage === 'undefined' ? null : localStorage);

function read<T>(key: string): T | null {
  try {
    const raw = store()?.getItem(KEY + key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
  try {
    store()?.setItem(KEY + key, JSON.stringify(value));
  } catch {
    // Private mode or a full store: the game still plays with its defaults.
  }
}

export function loadSettings(userId: string | null, id: GameId): GameSettings {
  const saved = read<Partial<GameSettings>>(`${userId ?? 'guest'}:${id}`);
  const base = defaultSettings(id);
  if (!saved) return base;
  return {
    filters: {
      areas: Array.isArray(saved.filters?.areas) ? saved.filters.areas : [],
      categories: Array.isArray(saved.filters?.categories) ? saved.filters.categories : [],
      difficulty: saved.filters?.difficulty,
    },
    rules: { ...base.rules, ...(saved.rules ?? {}) },
    bots: typeof saved.bots === 'number' && BOT_COUNT_OPTIONS[id].includes(saved.bots) ? saved.bots : base.bots,
    botLevel: BOT_LEVELS.some((b) => b.value === saved.botLevel) ? (saved.botLevel as BotChoice) : 'intermediate',
  };
}

export function saveSettings(userId: string | null, id: GameId, settings: GameSettings): void {
  write(`${userId ?? 'guest'}:${id}`, settings);
}

export function loadReviewsMode(userId: string | null): ReviewsMode {
  const saved = read<string>(`${userId ?? 'guest'}:reviews`);
  return saved === 'back' || saved === 'off' ? saved : 'both';
}

export function saveReviewsMode(userId: string | null, mode: ReviewsMode): void {
  write(`${userId ?? 'guest'}:reviews`, mode);
}

/** Whether this player has seen a game's how-to; the setup screen opens it until they have. */
export function hasSeenHowTo(userId: string | null, id: GameId): boolean {
  return read<boolean>(`${userId ?? 'guest'}:howto:${id}`) === true;
}

export function markHowToSeen(userId: string | null, id: GameId): void {
  write(`${userId ?? 'guest'}:howto:${id}`, true);
}
