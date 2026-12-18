import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MCQSession } from '../MCQSession/MCQSession';
import { hasLongChoices } from '../shared/desktopChoices';
import type { MCQQuestion } from '../../types/question';

/** Rory, 15 Dec 2026: Enter should check a picked choice, and the keys carry on to Next. */
const question = {
  id: 'q', type: 'mcq', structureId: 'iliocostalis', region: 'spine', category: 'muscle', difficulty: 'core', promptKind: 'action',
  prompt: 'What is the action of Iliocostalis?', correctIndex: 0, explanation: '',
  choices: ['Extends the spine and laterally flexes the trunk.', 'Adducts the fingers.', 'Extends and radially deviates the wrist.', 'Flexes the toes.'],
} as unknown as MCQQuestion;

describe('Enter on a multiple choice question', () => {
  it('does nothing before a choice is picked, checks once one is, then 1/2/3 rate and Enter goes on', () => {
    const onAnswer = vi.fn();
    const onNext = vi.fn();
    render(<MCQSession question={question} imagesById={new Map()} onAnswer={onAnswer} onNext={onNext} />);
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(screen.getByRole('button', { name: 'Check answer' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Adducts/ }));
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(screen.queryByRole('button', { name: 'Check answer' })).toBeNull();
    fireEvent.keyDown(window, { key: '2' });
    expect(onAnswer).toHaveBeenCalledWith(expect.objectContaining({ confidence: 'medium', correct: false }));
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('stacks the choices once any one is a sentence', () => {
    expect(hasLongChoices(question.choices)).toBe(true);
    expect(hasLongChoices(['Iliocostalis', 'Longissimus'])).toBe(false);
  });
});
