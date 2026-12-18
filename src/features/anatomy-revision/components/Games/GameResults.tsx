import type { GameInfo } from '../../games/catalog';
import type { ReviewCreditMode } from '../../games/settings';
import { ordinal } from './play';
import { PlayerPiece } from './pieces';
import { GuestBanner } from './GuestBanner';
import type { GameResult } from './types';

/** The end of a game: where everyone finished, how you did, and what comes back in your reviews. */
export function GameResults({
  game,
  result,
  creditMode,
  signedIn,
  compact,
  onAgain,
  onSettings,
  onDone,
  onSignUp,
}: {
  game: GameInfo;
  result: GameResult;
  creditMode: ReviewCreditMode;
  signedIn: boolean;
  compact: boolean;
  onAgain: () => void;
  onSettings: () => void;
  onDone: () => void;
  /** A guest: show our sign-up banner. */
  onSignUp?: () => void;
}) {
  const place = result.standings.findIndex((s) => s.player.you) + 1;
  const alone = result.standings.length === 1;
  const headline = alone ? 'Game over' : place === 1 ? 'You win' : `You finished ${ordinal(place)}`;
  const reviewsNote = !signedIn
    ? null
    : creditMode === 'off'
      ? 'Counting games towards your reviews is off.'
      : creditMode === 'both' && !game.pushOnly
        ? 'Your right answers were pushed back in your reviews, and these come back tomorrow:'
        : 'Your right answers were pushed back in your reviews.';
  return (
    <div className={`flex flex-col ${compact ? 'gap-5' : 'max-w-[640px] gap-7'}`}>
      <div>
        <div style={{ font: '500 12px/1 var(--font-mono)', letterSpacing: '.08em', textTransform: 'uppercase', color: 'var(--ink3)' }}>{game.name}</div>
        <h1 className="m-0 mt-2" style={{ font: `500 ${compact ? 32 : 48}px/1.02 var(--font-display)`, letterSpacing: '-.02em' }}>
          {headline}
        </h1>
        {result.answered > 0 && (
          <p className="m-0 mt-2" style={{ color: 'var(--ink2)' }}>
            {result.correct} of {result.answered} right.
          </p>
        )}
      </div>

      <ol className="m-0 flex list-none flex-col gap-2 p-0" aria-label="Final standings">
        {result.standings.map((s, i) => (
          <li
            key={s.player.id}
            className="flex items-center gap-3 rounded-[12px] px-4 py-3"
            style={{ background: s.player.you ? 'var(--accs)' : 'var(--sf)', border: `1px solid ${s.player.you ? 'var(--acc)' : 'var(--line)'}` }}
          >
            <span className="w-7 tabular-nums" style={{ font: '600 14px/1 var(--font-mono)', color: 'var(--ink3)' }}>
              {i + 1}
            </span>
            <PlayerPiece piece={s.player.piece} you={s.player.you} size={32} />
            <span className="min-w-0 flex-1 truncate">{s.player.name}</span>
            {s.detail && <span className="hidden text-[13px] sm:inline" style={{ color: 'var(--ink3)' }}>{s.detail}</span>}
            <span className="tabular-nums" style={{ font: '600 15px/1 var(--font-ui)' }}>
              {s.score} <span style={{ color: 'var(--ink3)', fontWeight: 500 }}>{result.unit}</span>
            </span>
          </li>
        ))}
      </ol>

      {onSignUp && <GuestBanner compact={compact} onSignUp={onSignUp} after />}
      {reviewsNote && (
        <div className="flex flex-col gap-2">
          <p className="m-0 text-[14.5px]" style={{ color: 'var(--ink2)' }}>
            {reviewsNote}
          </p>
          {creditMode === 'both' && !game.pushOnly && result.missed.length > 0 && (
            <ul className="m-0 flex flex-wrap gap-2 p-0" style={{ listStyle: 'none' }}>
              {result.missed.map((m) => (
                <li key={m.structureId} className="rounded-full px-3 py-1 text-[13.5px]" style={{ background: 'var(--sf)', border: '1px solid var(--line)' }}>
                  {m.name}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className={`flex gap-3 ${compact ? 'flex-col' : 'flex-wrap'}`}>
        <button type="button" onClick={onAgain} className="min-h-[48px] rounded-[12px] px-6" style={{ background: 'var(--acc-fill, var(--acc))', color: 'var(--onacc)', font: '600 15px/1 var(--font-ui)' }}>
          Play again
        </button>
        <button type="button" onClick={onSettings} className="min-h-[48px] rounded-[12px] px-6" style={{ border: '1.2px solid var(--line)', color: 'var(--ink2)', font: '500 15px/1 var(--font-ui)' }}>
          Change settings
        </button>
        <button type="button" onClick={onDone} className="min-h-[48px] rounded-[12px] px-6" style={{ border: '1.2px solid var(--line)', color: 'var(--ink2)', font: '500 15px/1 var(--font-ui)' }}>
          Back to games
        </button>
      </div>
    </div>
  );
}
