import { createContext } from 'react';
import type { RatingPreview } from '../../hooks/useRevisionSession';

/**
 * The real days each confidence rating gives the question on screen
 * (useRevisionSession previewDays). Null outside a session that saves answers,
 * such as the trial, where the buttons keep their usual labels.
 */
export const RatingPreviewContext = createContext<RatingPreview | null>(null);

/** "tomorrow", "2 days". */
export function daysLabel(days: number): string {
  return days <= 1 ? 'tomorrow' : `${days} days`;
}
