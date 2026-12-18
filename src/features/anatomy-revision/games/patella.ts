/**
 * Pass the Patella's prompts, built from the app's own muscle data (concepts
 * doc, game 6): "Name a muscle supplied by the femoral nerve", "Name a muscle
 * that flexes the knee". Every prompt has a checked set of right answers.
 *
 * WHICH ANSWERS ARE RARE. A rare answer earns a star and gives the next player
 * less time. Until class-wide answer counts exist, an answer is rare when the
 * prompt is not what the muscle is best known for: an action listed after
 * the muscle's first, or a nerve that is one of two or more supplying it.
 * Gracilis flexing the knee, or adductor magnus on the tibial nerve.
 */
import { nerveKey } from '../lib/atlasLenses';
import { isAnswerMatch } from '../lib/answerMatching';
import { structureNameVariants } from '../lib/nameVariants';
import type { Area } from '../types/region';
import { areasOf, isMuscle, type AnatomyStructure, type MuscleStructure } from '../types/structure';

export interface PatellaAnswer {
  structureId: string;
  name: string;
  accepted: string[];
  rare: boolean;
}

export interface PatellaPrompt {
  id: string;
  text: string;
  answers: PatellaAnswer[];
}

const VERBS: Record<string, string> = {
  flexion: 'flexes',
  extension: 'extends',
  abduction: 'abducts',
  adduction: 'adducts',
  'external-rotation': 'laterally rotates',
  'internal-rotation': 'medially rotates',
  'lateral-flexion': 'laterally flexes',
  rotation: 'rotates',
  dorsiflexion: 'dorsiflexes',
  plantarflexion: 'plantarflexes',
  eversion: 'everts',
  inversion: 'inverts',
  pronation: 'pronates',
  supination: 'supinates',
  elevation: 'elevates',
  depression: 'depresses',
  protraction: 'protracts',
  retraction: 'retracts',
  'upward-rotation': 'upwardly rotates',
  'downward-rotation': 'downwardly rotates',
  opposition: 'opposes',
};

const PARTS: Record<string, string> = {
  hip: 'the hip',
  knee: 'the knee',
  ankle: 'the ankle',
  foot: 'the foot',
  'big-toe': 'the big toe',
  toe: 'the toes',
  'little-toe': 'the little toe',
  elbow: 'the elbow',
  forearm: 'the forearm',
  wrist: 'the wrist',
  finger: 'the fingers',
  'little-finger': 'the little finger',
  thumb: 'the thumb',
  shoulder: 'the shoulder',
  scapular: 'the scapula',
  neck: 'the neck',
  trunk: 'the trunk',
  spinal: 'the spine',
};

const SPECIAL: Record<string, string> = {
  'radial-deviation': 'radially deviates the wrist',
  'ulnar-deviation': 'ulnarly deviates the wrist',
  inspiration: 'helps you breathe in',
  expiration: 'helps you breathe out',
};

/** "knee-flexion" → "flexes the knee"; null for a tag with no clear wording (stabilisation, accessory breathing). */
export function actionPhrase(tag: string): string | null {
  if (SPECIAL[tag]) return SPECIAL[tag];
  // Longest movement that ends the tag, so "lateral-flexion" beats "flexion".
  const movement = Object.keys(VERBS)
    .filter((m) => tag.endsWith(`-${m}`))
    .sort((a, b) => b.length - a.length)[0];
  if (!movement) return null;
  const part = PARTS[tag.slice(0, -(movement.length + 1))];
  return part ? `${VERBS[movement]} ${part}` : null;
}

/** "Femoral nerve" → "the femoral nerve". */
function nerveWords(name: string): string {
  return `the ${name.charAt(0).toLowerCase()}${name.slice(1)}`;
}

function answerFor(m: MuscleStructure, rare: boolean): PatellaAnswer {
  return { structureId: m.id, name: m.name, accepted: structureNameVariants(m.name, m.aliases), rare };
}

/** Muscles in the chosen areas (any of them). */
export function musclesIn(structures: readonly AnatomyStructure[], areas: readonly Area[]): MuscleStructure[] {
  return structures.filter(isMuscle).filter((m) => areas.length === 0 || areasOf(m).some((a) => areas.includes(a)));
}

/**
 * Every prompt the chosen areas support with at least `minAnswers` right
 * answers. Answers outside the chosen areas still count as right (a muscle
 * supplied by the femoral nerve is one wherever it sits), but only muscles the
 * player can study are offered as answers at all.
 */
export function buildPatellaPrompts(structures: readonly AnatomyStructure[], areas: readonly Area[], minAnswers = 2): PatellaPrompt[] {
  const inScope = musclesIn(structures, areas);
  const scopeIds = new Set(inScope.map((m) => m.id));
  const all = structures.filter(isMuscle);
  const prompts: PatellaPrompt[] = [];

  const byNerve = new Map<string, { m: MuscleStructure; rare: boolean }[]>();
  for (const m of all) {
    const keys = [...new Set(m.nerve.map((n) => nerveKey(n.name)).filter((k): k is string => !!k))];
    keys.forEach((key, i) => {
      byNerve.set(key, [...(byNerve.get(key) ?? []), { m, rare: keys.length > 1 && i > 0 }]);
    });
  }
  for (const [nerve, list] of byNerve) {
    if (!list.some(({ m }) => scopeIds.has(m.id))) continue;
    prompts.push({ id: `nerve:${nerve}`, text: `Name a muscle supplied by ${nerveWords(nerve)}`, answers: list.map(({ m, rare }) => answerFor(m, rare)) });
  }

  const byAction = new Map<string, { m: MuscleStructure; rare: boolean }[]>();
  for (const m of all) {
    m.actions.forEach((tag, i) => byAction.set(tag, [...(byAction.get(tag) ?? []), { m, rare: i > 0 }]));
  }
  for (const [tag, list] of byAction) {
    const phrase = actionPhrase(tag);
    if (!phrase || !list.some(({ m }) => scopeIds.has(m.id))) continue;
    prompts.push({ id: `action:${tag}`, text: `Name a muscle that ${phrase}`, answers: list.map(({ m, rare }) => answerFor(m, rare)) });
  }

  return prompts.filter((p) => p.answers.length >= minAnswers);
}

/** The answer a typed guess names, if any. */
export function matchPatellaAnswer(prompt: PatellaPrompt, text: string): PatellaAnswer | null {
  if (!text.trim()) return null;
  return prompt.answers.find((a) => isAnswerMatch(text, a.accepted)) ?? null;
}

/**
 * Fewest right answers a prompt needs for this many players (owner, 18 Dec
 * 2026): one per player, and never fewer than two.
 */
export function minAnswersFor(players: number): number {
  return Math.max(2, players);
}

/* ------------------------------------------------------------------ */
/* The game itself, as pure steps, so the rules can be tested alone.   */
/* ------------------------------------------------------------------ */

/** Seconds of fuse for each "Fuse length" option (catalog rule "fuse"). */
export const FUSE_RANGES: Record<number, [number, number]> = { 0: [6, 15], 1: [10, 30], 2: [20, 45] };
/** A rare answer takes this much off the next player's time. */
export const RARE_CUT_SECONDS = 4;
/** Never fewer than this left after a rare cut. */
export const LEAST_AFTER_CUT_SECONDS = 3;
/** How long the pop shows before the patella moves on. */
export const POP_MS = 1100;
/** Stars for a life. */
export const STARS_FOR_LIFE = 3;

export interface PatellaConfig {
  lives: number;
  /** Most lives a player can hold; never below `lives`. */
  cap: number;
  fuse: [number, number];
  /** Seconds a player is given at least when the patella reaches them. */
  minTime: number;
  /** Seconds before the prompt changes, if not every answer has been said. */
  promptTime: number;
}

export interface PatellaSeat {
  id: string;
  lives: number;
  stars: number;
  /** Right answers given. */
  answers: number;
  /** The last answer this player gave, shown under their seat. */
  said?: string;
}

export interface PatellaState {
  seats: PatellaSeat[];
  /** Who holds the patella. */
  turn: number;
  /** When the hidden fuse runs out (ms). */
  deadline: number;
  prompt: PatellaPrompt;
  promptAt: number;
  /** Answers said for this prompt: structure id → who said it. */
  used: { structureId: string; name: string; by: string; rare: boolean }[];
  /** Ids in the order they went out. */
  outOrder: string[];
  /** Nothing can be answered before this (the pop showing). */
  pausedUntil: number;
  /** The seat that just popped, while the pop shows. */
  popSeat: number | null;
  over: boolean;
}

export type SubmitOutcome =
  | { kind: 'not-turn' }
  | { kind: 'nope' }
  | { kind: 'used'; name: string; by: string }
  | { kind: 'ok' | 'rare'; answer: PatellaAnswer; lifeEarned: boolean; promptDone: boolean };

export function alive(seat: PatellaSeat): boolean {
  return seat.lives > 0;
}

/** The next seat round the circle that is still in, after `from`. */
export function nextAlive(seats: readonly PatellaSeat[], from: number): number {
  for (let k = 1; k <= seats.length; k++) {
    const j = (from + k) % seats.length;
    if (alive(seats[j])) return j;
  }
  return from;
}

export function fuseLength(config: PatellaConfig, rng: () => number): number {
  const [lo, hi] = config.fuse;
  return lo + rng() * (hi - lo);
}

export function startPatella(ids: string[], prompt: PatellaPrompt, config: PatellaConfig, now: number, rng: () => number): PatellaState {
  return {
    seats: ids.map((id) => ({ id, lives: config.lives, stars: 0, answers: 0 })),
    turn: 0,
    deadline: now + fuseLength(config, rng) * 1000,
    prompt,
    promptAt: now,
    used: [],
    outOrder: [],
    pausedUntil: 0,
    popSeat: null,
    over: false,
  };
}

/**
 * Hand the patella to `to`. The fuse keeps burning: the holder gets what is
 * left, topped up to the least time, less the rare cut.
 */
export function passTo(state: PatellaState, to: number, rareCut: boolean, config: PatellaConfig, now: number): PatellaState {
  let left = Math.max((state.deadline - now) / 1000, config.minTime);
  if (rareCut) left = Math.max(LEAST_AFTER_CUT_SECONDS, left - RARE_CUT_SECONDS);
  return { ...state, turn: to, deadline: now + left * 1000 };
}

/**
 * `seat` submits `text`. Only the holder can; a wrong or repeated answer costs
 * nothing (owner, 18 Dec 2026). A right one is kept, may earn a star and a
 * life, and passes the patella on.
 */
export function submitPatella(
  state: PatellaState,
  seat: number,
  text: string,
  config: PatellaConfig,
  now: number,
): { state: PatellaState; outcome: SubmitOutcome } {
  if (state.over || seat !== state.turn || now < state.pausedUntil) return { state, outcome: { kind: 'not-turn' } };
  const answer = matchPatellaAnswer(state.prompt, text);
  if (!answer) return { state, outcome: { kind: 'nope' } };
  const said = state.used.find((u) => u.structureId === answer.structureId);
  if (said) return { state, outcome: { kind: 'used', name: said.name, by: said.by } };

  const cap = Math.max(config.cap, config.lives);
  let lifeEarned = false;
  const seats = state.seats.map((s, i) => {
    if (i !== seat) return s;
    let { stars, lives } = s;
    if (answer.rare) {
      stars++;
      if (stars >= STARS_FOR_LIFE) {
        stars = 0;
        if (lives < cap) {
          lives++;
          lifeEarned = true;
        }
      }
    }
    return { ...s, stars, lives, answers: s.answers + 1, said: answer.name };
  });
  const used = [...state.used, { structureId: answer.structureId, name: answer.name, by: state.seats[seat].id, rare: answer.rare }];
  const promptDone = used.length >= state.prompt.answers.length;
  const next = passTo({ ...state, seats, used }, nextAlive(seats, seat), answer.rare, config, now);
  return { state: next, outcome: { kind: answer.rare ? 'rare' : 'ok', answer, lifeEarned, promptDone } };
}

/**
 * The fuse ran out on the holder: they lose exactly one life (owner, 18 Dec
 * 2026), the pop shows, and the patella skips to the next player still in
 * with a fresh fuse. The game is over once one player is left, or you are out.
 */
export function popPatella(state: PatellaState, config: PatellaConfig, now: number, rng: () => number, youId = 'you'): PatellaState {
  if (state.over) return state;
  const holder = state.turn;
  const seats = state.seats.map((s, i) => (i === holder ? { ...s, lives: Math.max(0, s.lives - 1) } : s));
  const outOrder = seats[holder].lives === 0 ? [...state.outOrder, seats[holder].id] : state.outOrder;
  const left = seats.filter(alive);
  const youOut = seats.some((s) => s.id === youId && !alive(s));
  const over = left.length <= 1 || youOut;
  const pausedUntil = now + POP_MS;
  return {
    ...state,
    seats,
    outOrder,
    over,
    popSeat: holder,
    pausedUntil,
    turn: over ? holder : nextAlive(seats, holder),
    deadline: pausedUntil + fuseLength(config, rng) * 1000,
  };
}

/** A new prompt: every answer said, or its time is up. Picks one other than the current where it can. */
export function pickPrompt(prompts: readonly PatellaPrompt[], players: number, current: PatellaPrompt | null, rng: () => number): PatellaPrompt | null {
  const fit = prompts.filter((p) => p.answers.length >= minAnswersFor(players));
  if (!fit.length) return null;
  const fresh = fit.filter((p) => p.id !== current?.id);
  const from = fresh.length ? fresh : fit;
  return from[Math.floor(rng() * from.length)];
}

export function withPrompt(state: PatellaState, prompt: PatellaPrompt, now: number): PatellaState {
  return { ...state, prompt, promptAt: now, used: [], seats: state.seats.map((s) => ({ ...s, said: undefined })) };
}

/** Final order, best first: players still in (most lives, then answers), then the last out down to the first out. */
export function patellaStandings(state: PatellaState): { id: string; answers: number; outPlace: number | null }[] {
  const still = state.seats
    .filter(alive)
    .sort((a, b) => b.lives - a.lives || b.answers - a.answers)
    .map((s) => ({ id: s.id, answers: s.answers, outPlace: null }));
  const out = [...state.outOrder].reverse().map((id) => {
    const s = state.seats.find((x) => x.id === id)!;
    return { id, answers: s.answers, outPlace: state.outOrder.indexOf(id) + 1 };
  });
  return [...still, ...out];
}
