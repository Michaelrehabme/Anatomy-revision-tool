import type { Area } from '../types/region';
import { AREA_LABELS } from '../types/region';

/** Seconds-per-question the setup screens have always assumed (0.45 min). Shared so Today and Setup agree. */
export const MINUTES_PER_QUESTION = 0.45;

export function minutesFor(questionCount: number): number {
  return Math.max(1, Math.round(questionCount * MINUTES_PER_QUESTION));
}

/**
 * The headline for a first visit: an invitation naming what they chose, in
 * place of "0 due for review". One area is named; several are "your areas";
 * none (Skip) is simply a short session.
 */
export function firstRunTitle(areas: readonly Area[]): string {
  if (areas.length === 1) return `Start with the ${AREA_LABELS[areas[0]].toLowerCase()}`;
  if (areas.length > 1) return 'Start with your areas';
  return 'Start with a short session';
}

/**
 * One line under each of Today's buttons, saying how they differ (owner, 28
 * Nov 2026). Both give the student's own share of new structures; what
 * differs is which (lib/dailySession.ts).
 */
export const DAILY_BUTTON_LINES = {
  continue: 'Finishes what is due, with new structures near what you have been working on.',
  fresh: 'Moves to what you have not seen lately, with new structures from the areas you have done least.',
  custom: 'Pick the areas and question types yourself.',
} as const;

/** The line above the buttons while something is due: the share both of them give. */
export function dailyShareLine(percent: number): string {
  return `Both reviews give ${percent}% new structures, as set in your Account.`;
}

/**
 * Today's line when the review's new structures have moved on past the areas
 * the student is studying (lib/dailySession.ts newMaterialAreas). Null while
 * their own areas still have enough.
 */
export function movedOnLine(chosen: readonly string[], finished: readonly string[], movedOnTo: readonly string[]): string | null {
  if (!movedOnTo.length) return null;
  const list = (names: readonly string[]) =>
    names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  const why = finished.length === chosen.length ? `You have met everything in ${list(chosen)}` : `You have nearly met everything in ${list(chosen)}`;
  return `${why}, so new structures now also come from ${list(movedOnTo)}.`;
}
