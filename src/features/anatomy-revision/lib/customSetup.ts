import type { Area } from '../types/region';
import { normaliseAreas } from '../types/region';
import type { Category } from '../types/structure';
import type { OinaPromptKind, QuestionType } from '../types/question';
import { ASKED_FACT_KINDS } from '../types/question';
import { QUESTION_FORMATS } from './questionFormats';

/**
 * The choices behind the last Custom session a student began, so the setup
 * screen opens on them next time instead of on the defaults.
 *
 * WHY. Finishing a custom session dropped every choice: the setup screen held
 * them in component state, which went the moment the session started. A
 * student doing the same drill twice in a row had to pick the formats,
 * categories, length and session type again (owner, 4 Dec 2026: "my choices
 * arent saved and i have to input them again").
 *
 * Kept on the device, like the other study preferences (lib/preferences.ts),
 * and keyed by account so two people sharing a laptop do not inherit each
 * other's setup. Saved when a session BEGINS, not on every tap: "the last
 * session I did" is what a student expects to come back to.
 */

export type SessionMode = 'practice' | 'adaptive' | 'assessment';

export interface CustomSetupChoices {
  areas: Area[];
  types: QuestionType[];
  /** Empty means every category, as on the picker. */
  categories: Category[];
  mode: SessionMode;
  /** Question count. Ignored while allCards is on. */
  count: number;
  /** OINA's "All N cards" length. */
  allCards: boolean;
  useSrs: boolean;
  oinaFacts: OinaPromptKind[];
  groups: string[];
  timerMinutes: number;
}

const PREFIX = 'anatomy-revision:v1:customSetup:';
const PICKABLE_TYPES = new Set<QuestionType>(QUESTION_FORMATS.map((f) => f.value));
const CATEGORIES = new Set<Category>(['muscle', 'bone', 'landmark', 'joint', 'ligament']);
const MODES = new Set<SessionMode>(['practice', 'adaptive', 'assessment']);

const keyFor = (userId: string | null) => `${PREFIX}${userId ?? 'guest'}`;

const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];

/**
 * Reads back a saved setup, dropping anything no longer offered. A format
 * that has since been retired, or a hand-edited value, must leave a setup
 * that still builds — so an empty format list counts as nothing saved.
 */
export function parseCustomSetup(raw: unknown): CustomSetupChoices | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const types = strings(r.types).filter((t): t is QuestionType => PICKABLE_TYPES.has(t as QuestionType));
  if (types.length === 0) return null;
  const count = typeof r.count === 'number' && Number.isInteger(r.count) && r.count > 0 ? r.count : null;
  if (count === null) return null;
  const oinaFacts = strings(r.oinaFacts).filter((f): f is OinaPromptKind => ASKED_FACT_KINDS.includes(f as OinaPromptKind));
  return {
    areas: normaliseAreas(strings(r.areas)),
    types,
    categories: strings(r.categories).filter((c): c is Category => CATEGORIES.has(c as Category)),
    mode: MODES.has(r.mode as SessionMode) ? (r.mode as SessionMode) : 'practice',
    count,
    allCards: r.allCards === true,
    useSrs: r.useSrs !== false,
    // An empty list would leave OINA unbuildable; fall back to every fact.
    oinaFacts: oinaFacts.length ? oinaFacts : [...ASKED_FACT_KINDS],
    groups: strings(r.groups),
    timerMinutes: typeof r.timerMinutes === 'number' && r.timerMinutes >= 0 ? Math.trunc(r.timerMinutes) : 0,
  };
}

export function getCustomSetup(userId: string | null): CustomSetupChoices | null {
  try {
    const raw = localStorage.getItem(keyFor(userId));
    return raw === null ? null : parseCustomSetup(JSON.parse(raw));
  } catch {
    // Private browsing, storage disabled or a corrupt value: start from the defaults.
    return null;
  }
}

export function saveCustomSetup(userId: string | null, choices: CustomSetupChoices): void {
  try {
    localStorage.setItem(keyFor(userId), JSON.stringify(choices));
  } catch {
    // Storage full or unavailable; the choices just won't carry over.
  }
}

/**
 * How a saved count shows on a length picker whose presets differ by screen
 * (desktop offers 10/20/40, the phone 10/15/25…): a preset lights its chip,
 * anything else fills the Custom box.
 */
export function lengthPickerState(count: number, presets: readonly number[]): { customActive: boolean; customLength: string } {
  return presets.includes(count) ? { customActive: false, customLength: '' } : { customActive: true, customLength: String(count) };
}

/** Forgets the saved setup, for the setup screen's "Reset choices". */
export function clearCustomSetup(userId: string | null): void {
  try {
    localStorage.removeItem(keyFor(userId));
  } catch {
    // Nothing saved that we can reach; nothing to forget.
  }
}
