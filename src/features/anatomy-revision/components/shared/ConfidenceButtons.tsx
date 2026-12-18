import { useContext, useEffect, useState } from 'react';
import type { Confidence } from '../../types/attempt';
import { recordHintShown, shouldShowHint } from '../../lib/firstTimeHints';
import { RatingPreviewContext, daysLabel } from './ratingPreview';

const OPTIONS: { value: Confidence; label: string; hint: string }[] = [
  { value: 'hard', label: 'Hard', hint: '1 day' },
  { value: 'medium', label: 'Medium', hint: '4 days' },
  { value: 'easy', label: 'Easy', hint: '10 days' },
];

interface ConfidenceButtonsProps {
  onRate: (confidence: Confidence) => void;
  /** Desktop mockup says "How confident?", mobile says "How did that feel?" — shared component, per-breakpoint copy. */
  label?: string;
  /**
   * Whether the answer was right, and how much of a multi-part one. With a
   * session's preview (RatingPreviewContext) the buttons then show the days
   * this answer will really get for each rating, which depend on the
   * question's level and whether it was right (owner, 4 Dec 2026: "number of
   * real days makes sense"). Without them the labels are the usual 1/4/10.
   */
  correct?: boolean;
  partialCredit?: number;
}


/**
 * The three confidence buttons on the answer-feedback band (mockup screen
 * 08) / bottom sheet (mobile screen 08), shared across every question type
 * and both breakpoints — this is what actually drives
 * updateMasteryAfterAttempt/dueAt (see useRevisionSession.submitAnswer), so
 * every format needs it, not just flashcards. Hints show representative
 * next-review intervals (the desktop mockup's 1/4/10-day example — the
 * mobile mockup's own numbers differ slightly, tomorrow/4/11 days;
 * standardized on one set app-wide rather than forking copy per breakpoint,
 * consistent with the "Medium" vs "Fine" label decision) rather than a live
 * per-structure computeNextReview preview, to avoid an extra fetch per
 * question just for a label.
 *
 * The first few times, a one-line explanation sits above the buttons. This
 * is the one mechanic the whole scheduler depends on, and onboarding copy
 * read before the first question does not stick — the moment to explain it
 * is the moment it is asked.
 */
export function ConfidenceButtons({ onRate, label = 'How confident?', correct, partialCredit }: ConfidenceButtonsProps) {
  const [showHint] = useState(() => shouldShowHint('confidence'));
  const preview = useContext(RatingPreviewContext);
  const hintFor = (value: Confidence, fallback: string): string => {
    if (!preview || correct === undefined) return fallback;
    try {
      return daysLabel(preview(value, correct, partialCredit));
    } catch {
      return fallback;
    }
  };
  useEffect(() => {
    if (showHint) recordHintShown('confidence');
  }, [showHint]);

  // Keys 1, 2 and 3 pick Hard, Medium and Easy (15 Dec 2026), so a desktop
  // student can check with Enter, rate and press Enter for Next without the mouse.
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      const opt = OPTIONS[Number(e.key) - 1];
      if (!opt || !/^[123]$/.test(e.key)) return;
      e.preventDefault();
      onRate(opt.value);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onRate]);

  return (
    <div>
      <div style={{ font: '500 10px/1 var(--font-mono)', letterSpacing: '.16em', textTransform: 'uppercase', color: 'var(--ink3)' }}>
        {label}
      </div>
      {showHint && (
        <p className="mt-2.5 text-sm leading-snug" style={{ color: 'var(--ink2)' }}>
          This sets when you see it again. Be honest: a lucky guess marked Easy goes the furthest out.
        </p>
      )}
      <div className="mt-3.5 flex gap-2.5">
        {OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => onRate(opt.value)}
            className="flex min-h-[72px] flex-1 flex-col items-center justify-center gap-1 rounded-[3px]"
            style={{ border: '1.4px solid var(--line)', background: 'var(--sf)' }}
          >
            <span style={{ fontSize: 16.5, color: 'var(--ink)' }}>{opt.label}</span>
            <span style={{ font: '400 11px/1 var(--font-mono)', color: 'var(--ink3)' }}>{hintFor(opt.value, opt.hint)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
