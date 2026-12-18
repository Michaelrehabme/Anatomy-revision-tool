import { useEffect, useRef } from 'react';
import type { GameInfo } from '../../games/catalog';
import { GameIcon } from './GameIcon';

/**
 * A game's one-screen how-to (concepts doc, "Release plan"): shown before a
 * player's first game of it, and from "How to play" on its card.
 */
export function HowToPlay({ game, onClose, closeLabel = 'Got it' }: { game: GameInfo; onClose: () => void; closeLabel?: string }) {
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    button.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" style={{ background: 'var(--scrim, rgba(0,0,0,.5))' }}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="howto-title"
        className="m-0 flex max-h-[90dvh] w-full max-w-[520px] flex-col gap-4 overflow-y-auto rounded-t-[18px] p-6 sm:rounded-[18px]"
        style={{ background: 'var(--pg)', border: '1px solid var(--line)', color: 'var(--ink)' }}
      >
        <div className="flex items-center gap-3">
          <GameIcon id={game.id} size={48} />
          <div>
            <div style={{ font: '500 12px/1 var(--font-mono)', color: 'var(--ink3)', letterSpacing: '.08em', textTransform: 'uppercase' }}>How to play</div>
            <h2 id="howto-title" className="m-0 mt-1" style={{ font: '500 24px/1.1 var(--font-display)' }}>
              {game.name}
            </h2>
          </div>
        </div>
        <ol className="m-0 flex list-decimal flex-col gap-3 pl-5 text-[15.5px] leading-relaxed" style={{ color: 'var(--ink2)' }}>
          {game.howTo.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <button
          ref={button}
          type="button"
          onClick={onClose}
          className="min-h-[48px] rounded-[12px]"
          style={{ background: 'var(--acc-fill, var(--acc))', color: 'var(--onacc)', font: '600 15px/1 var(--font-ui)' }}
        >
          {closeLabel}
        </button>
      </div>
    </div>
  );
}
