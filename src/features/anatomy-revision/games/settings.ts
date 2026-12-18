/**
 * A game's setup, as chosen on its setup screen, and the one Games-wide
 * setting: whether game answers count towards reviews.
 *
 * Every game is personalisable (owner, 18 Dec 2026): the Custom session
 * choices that apply to it (areas, structure types, question kinds), its own
 * rules, and its bots. A player can save their choices as that game's
 * default, kept on this device as Custom session's are (lib/customSetup.ts).
 */
import { AREAS, normaliseAreas, type Area } from '../types/region';
import { CATEGORIES, type Category } from '../types/structure';
import { GAMES_BY_ID, type GameId, type GameInfo, type GameKind } from './catalog';
import { BOT_CHOICES, type BotChoice } from './bots';

export interface GameChoices {
  /** Empty: every area the player can use. */
  areas: Area[];
  /** Empty: every structure type the game can ask about. */
  categories: Category[];
  kinds: GameKind[];
  bots: number;
  /** One level for every bot, or Mixed. */
  botLevel: BotChoice;
  /** The game's own rules, by GameRule.key. */
  rules: Record<string, number>;
}

export function defaultChoices(game: GameInfo): GameChoices {
  return {
    areas: [],
    categories: [],
    kinds: [...game.defaultKinds],
    bots: game.bots.default,
    botLevel: 'intermediate',
    rules: Object.fromEntries(game.rules.map((r) => [r.key, r.default])),
  };
}

/** A rule's value, falling back to its default when missing or no longer offered. */
export function ruleValue(game: GameInfo, choices: GameChoices, key: string): number {
  const rule = game.rules.find((r) => r.key === key);
  if (!rule) throw new Error(`${game.id} has no rule ${key}`);
  const value = choices.rules[key];
  return rule.options.some((o) => o.value === value) ? value : rule.default;
}

const keyFor = (id: GameId, userId: string | null) => `anatomy-revision:v1:game:${id}:${userId ?? 'guest'}`;

/** Saved choices, cleaned against what the game offers today; null when none are saved. */
export function parseGameChoices(game: GameInfo, raw: unknown): GameChoices | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const base = defaultChoices(game);
  const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
  const kinds = list(r.kinds).filter((k): k is GameKind => game.kinds.includes(k as GameKind));
  const bots = typeof r.bots === 'number' && Number.isInteger(r.bots) ? Math.min(game.bots.max, Math.max(game.bots.min, r.bots)) : base.bots;
  const rules: Record<string, number> = { ...base.rules };
  if (r.rules && typeof r.rules === 'object') {
    for (const rule of game.rules) {
      const v = (r.rules as Record<string, unknown>)[rule.key];
      if (typeof v === 'number' && rule.options.some((o) => o.value === v)) rules[rule.key] = v;
    }
  }
  return {
    areas: normaliseAreas(list(r.areas)).filter((a) => AREAS.includes(a)),
    categories: list(r.categories).filter((c): c is Category => CATEGORIES.includes(c as Category) && game.categories.includes(c as Category)),
    kinds: game.kinds.length && kinds.length === 0 ? base.kinds : kinds,
    bots,
    botLevel: BOT_CHOICES.includes(r.botLevel as BotChoice) ? (r.botLevel as BotChoice) : base.botLevel,
    rules,
  };
}

export function getGameChoices(id: GameId, userId: string | null): GameChoices {
  const game = GAMES_BY_ID.get(id)!;
  try {
    const raw = localStorage.getItem(keyFor(id, userId));
    if (raw) return parseGameChoices(game, JSON.parse(raw)) ?? defaultChoices(game);
  } catch {
    // Private browsing or a corrupt value: start from the defaults.
  }
  return defaultChoices(game);
}

export function saveGameChoices(id: GameId, userId: string | null, choices: GameChoices): void {
  try {
    localStorage.setItem(keyFor(id, userId), JSON.stringify(choices));
  } catch {
    // Storage full or disabled: the choices still apply to this game.
  }
}

export function clearGameChoices(id: GameId, userId: string | null): void {
  try {
    localStorage.removeItem(keyFor(id, userId));
  } catch {
    // Nothing to clear.
  }
}

/**
 * "Count towards my reviews", one setting for every game (owner, 18 Dec 2026):
 * - both: a right answer pushes the question back, a wrong one brings it forward (the default);
 * - push-only: right answers push back, wrong ones change nothing;
 * - off: games leave reviews alone.
 */
export type ReviewCreditMode = 'both' | 'push-only' | 'off';
export const REVIEW_CREDIT_MODES: ReviewCreditMode[] = ['both', 'push-only', 'off'];
export const REVIEW_CREDIT_LABELS: Record<ReviewCreditMode, { label: string; detail: string }> = {
  both: { label: 'Push back and bring forward', detail: 'Right answers push a question back, wrong ones bring it forward to tomorrow.' },
  'push-only': { label: 'Push back only', detail: 'Right answers push a question back. Wrong ones change nothing.' },
  off: { label: 'Off', detail: 'Games don’t change your reviews.' },
};

const creditKey = (userId: string | null) => `anatomy-revision:v1:gameReviewCredit:${userId ?? 'guest'}`;

export function getReviewCreditMode(userId: string | null): ReviewCreditMode {
  try {
    const v = localStorage.getItem(creditKey(userId));
    if (REVIEW_CREDIT_MODES.includes(v as ReviewCreditMode)) return v as ReviewCreditMode;
  } catch {
    // Fall through to the default.
  }
  return 'both';
}

export function setReviewCreditMode(userId: string | null, mode: ReviewCreditMode): void {
  try {
    localStorage.setItem(creditKey(userId), mode);
  } catch {
    // Not saved; the setting still applies until the page is reloaded.
  }
}

/** Whether the player has seen a game's how-to, so it shows before their first game only. */
const howToKey = (id: GameId) => `anatomy-revision:v1:gameHowToSeen:${id}`;
export function hasSeenHowTo(id: GameId): boolean {
  try {
    return localStorage.getItem(howToKey(id)) === '1';
  } catch {
    return false;
  }
}
export function markHowToSeen(id: GameId): void {
  try {
    localStorage.setItem(howToKey(id), '1');
  } catch {
    // Shown again next time; harmless.
  }
}

/**
 * The areas a game draws on: the chosen ones the player may use, or every
 * area they may use when none are chosen. Never an area outside the
 * entitlement, whatever was saved.
 */
export function gameAreas(chosen: readonly Area[], entitled: readonly Area[]): Area[] {
  const kept = chosen.filter((a) => entitled.includes(a));
  return kept.length ? kept : [...entitled];
}
