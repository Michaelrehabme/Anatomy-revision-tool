/*
 * How the desktop answer column lays out its choice buttons (15 Dec 2026).
 *
 * Short choices (structure names) sit two to a row in large type. Once any
 * choice is a sentence, such as an action or an origin, two columns squeeze
 * it into five or six lines of large type and the column has to scroll, so
 * the choices stack one per row, full width, in a slightly smaller size.
 * Every choice in a question uses the same layout, so none looks different.
 */

/** Longest choice, in characters, that still reads well in a half-width button. */
export const SHORT_CHOICE_MAX = 32;

export function hasLongChoices(choices: readonly string[]): boolean {
  return choices.some((choice) => choice.length > SHORT_CHOICE_MAX);
}

export interface DesktopChoiceLayout {
  /** Class names for the group that holds the buttons. */
  group: string;
  /** Class names for each button: size, padding and type size. */
  button: string;
}

export function desktopChoiceLayout(choices: readonly string[], shortType: 'text-xl' | 'text-lg'): DesktopChoiceLayout {
  if (hasLongChoices(choices)) {
    return { group: 'grid grid-cols-1 gap-2.5', button: 'min-h-[56px] py-3 text-[17px] leading-snug' };
  }
  return { group: 'grid grid-cols-2 gap-3.5', button: `min-h-[64px] py-3 ${shortType} leading-snug` };
}

/** The choice's words: a very long word wraps inside the button instead of running out of it. */
export const CHOICE_TEXT_CLASS = 'min-w-0 flex-1 break-words';
