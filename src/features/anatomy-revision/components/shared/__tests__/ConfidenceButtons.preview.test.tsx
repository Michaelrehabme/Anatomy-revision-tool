import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ConfidenceButtons } from '../ConfidenceButtons';
import { RatingPreviewContext } from '../ratingPreview';
import type { RatingPreview } from '../../../hooks/useRevisionSession';

describe('ConfidenceButtons: the real days (owner, 4 Dec 2026)', () => {
  const preview: RatingPreview = (confidence, correct) => (!correct ? 1 : confidence === 'hard' ? 1 : confidence === 'medium' ? 2 : 4);

  it("shows each rating's days for this question", () => {
    render(
      <RatingPreviewContext.Provider value={preview}>
        <ConfidenceButtons onRate={vi.fn()} correct />
      </RatingPreviewContext.Provider>,
    );
    expect(screen.getByText('tomorrow')).toBeInTheDocument();
    expect(screen.getByText('2 days')).toBeInTheDocument();
    expect(screen.getByText('4 days')).toBeInTheDocument();
  });

  it('shows tomorrow on every button for a wrong answer', () => {
    render(
      <RatingPreviewContext.Provider value={preview}>
        <ConfidenceButtons onRate={vi.fn()} correct={false} />
      </RatingPreviewContext.Provider>,
    );
    expect(screen.getAllByText('tomorrow')).toHaveLength(3);
  });

  it('keeps the usual labels outside a saved session', () => {
    render(<ConfidenceButtons onRate={vi.fn()} correct />);
    expect(screen.getByText('10 days')).toBeInTheDocument();
  });
});
