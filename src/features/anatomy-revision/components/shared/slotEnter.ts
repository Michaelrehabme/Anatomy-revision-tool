import type { KeyboardEvent } from 'react';

/**
 * Enter in a typed "from memory" box: moves on to the next box, and on the
 * last box checks the answer, so a student never has to reach for the mouse.
 * Ignored while an input method is still composing a word, when held down,
 * or with a modifier key.
 */
export function slotEnterHandler(questionId: string, index: number, slotCount: number, onCheck: () => void) {
  return (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter' || e.nativeEvent.isComposing || e.repeat) return;
    if (e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return;
    e.preventDefault();
    if (index < slotCount - 1) {
      document.getElementById(`${questionId}-slot-${index + 1}`)?.focus();
    } else {
      onCheck();
    }
  };
}

/** What the phone keyboard's Enter key says: "Next" until the last box. */
export function slotEnterKeyHint(index: number, slotCount: number): 'next' | 'done' {
  return index < slotCount - 1 ? 'next' : 'done';
}
