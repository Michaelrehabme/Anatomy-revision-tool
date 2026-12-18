import { useEffect, useRef } from 'react';

/*
 * Enter to move on, on the desktop choice questions (15 Dec 2026). Typed
 * questions get Enter for free from their text box; choice questions had no
 * box, and Enter only pressed whichever button had focus. With this, Enter
 * checks the picked answer and, once a confidence is chosen, goes to Next.
 *
 * `onEnter` returns true when it acted; the key's own default (pressing the
 * focused button) is then cancelled so nothing happens twice. A key typed
 * into a text box is left alone, as is Enter with a modifier or held down.
 */
export function useEnterKey(onEnter: (target: EventTarget | null) => boolean) {
  const latest = useRef(onEnter);
  latest.current = onEnter;
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.repeat || e.isComposing || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      if (latest.current(e.target)) e.preventDefault();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);
}

/** The choice button a key was pressed on, if any: its index among the group's buttons. */
export function choiceIndexOf(target: EventTarget | null): number | null {
  const el = target instanceof HTMLElement ? target.closest('button') : null;
  const group = el?.closest('[role="group"]');
  if (!el || !group) return null;
  const index = Array.from(group.querySelectorAll('button')).indexOf(el);
  return index < 0 ? null : index;
}
