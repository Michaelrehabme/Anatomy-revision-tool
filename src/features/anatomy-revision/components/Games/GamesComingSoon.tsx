import { useState } from 'react';
import { Link } from 'react-router-dom';
import { GAMES, GAME_ORDER, RELEASED, canPlay, guestGame, type GameId } from '../../lib/games/catalog';
import { loadReviewsMode, saveReviewsMode, type ReviewsMode } from '../../lib/games/rules';
import { GameIcon } from './GameIcon';

/**
 * The Games hub (owner, 18 Dec 2026). The "Count towards my reviews" setting
 * sits at the top and covers every game; under it, a card per game. A game
 * not yet released shows "Soon"; an admin can still open it to test.
 */
export const INSTAGRAM_URL = 'https://www.instagram.com/nearys_sportrehab/';

export function ComingSoonSticker({ small = false, label }: { small?: boolean; label?: string }) {
  return (
    <span
      className="inline-flex flex-none items-center rounded-full"
      style={{
        font: `600 ${small ? 9.5 : 11}px/1 var(--font-mono)`,
        letterSpacing: '.12em',
        textTransform: 'uppercase',
        padding: small ? '4px 7px' : '6px 10px',
        background: 'var(--accs)',
        color: 'var(--accd)',
        border: '1px solid var(--acc)',
      }}
    >
      {label ?? (small ? 'Soon' : 'Coming soon')}
    </span>
  );
}

const REVIEW_OPTIONS: { value: ReviewsMode; label: string; line: string }[] = [
  { value: 'both', label: 'Yes', line: 'Right answers move a question back in your reviews; wrong ones bring it forward.' },
  { value: 'back', label: 'Right only', line: 'Right answers move a question back. Wrong ones are left alone.' },
  { value: 'off', label: 'Off', line: 'Games never change your reviews.' },
];

export function ReviewsSetting({ userId, compact }: { userId: string | null; compact: boolean }) {
  const [mode, setMode] = useState<ReviewsMode>(() => loadReviewsMode(userId));
  const current = REVIEW_OPTIONS.find((o) => o.value === mode)!;
  return (
    <div className={`${compact ? 'p-3.5' : 'p-4'} rounded-[14px]`} style={{ background: 'var(--sf)', border: '1px solid var(--line)' }}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span style={{ font: '600 14.5px/1.2 var(--font-ui)', color: 'var(--ink)' }}>Count towards my reviews</span>
        <div className="flex gap-1 rounded-full p-1" role="radiogroup" aria-label="Count towards my reviews" style={{ background: 'var(--pg)', border: '1px solid var(--line)' }}>
          {REVIEW_OPTIONS.map((o) => {
            const on = o.value === mode;
            return (
              <button
                key={o.value}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => {
                  setMode(o.value);
                  saveReviewsMode(userId, o.value);
                }}
                className="min-h-[34px] rounded-full border-0 px-3"
                style={{ font: `${on ? 600 : 500} 13px/1 var(--font-ui)`, background: on ? 'var(--acc-fill)' : 'transparent', color: on ? 'var(--onacc)' : 'var(--ink2)' }}
              >
                {o.label}
              </button>
            );
          })}
        </div>
      </div>
      <p className="m-0 mt-2 text-[13px] leading-snug" style={{ color: 'var(--ink3)' }}>
        {current.line} Pass the Patella and Clue Ladder don't change reviews.
      </p>
    </div>
  );
}

export function GamesComingSoon({ compact = false, userId = null, isAdmin = false, guest = false, onOpen }: { compact?: boolean; userId?: string | null; isAdmin?: boolean; guest?: boolean; onOpen?: (id: GameId) => void }) {
  const anyOut = RELEASED.size > 0;
  const tryFree = guest ? guestGame() : null;
  return (
    <div className="flex flex-col">
      <div className="flex flex-wrap items-center gap-3">
        <h1 style={{ fontFamily: 'var(--font-display)', fontWeight: 500, fontSize: compact ? 30 : 52, lineHeight: 1.02, letterSpacing: compact ? '-.02em' : '-.026em', margin: 0 }}>
          Games
        </h1>
        {!anyOut && <ComingSoonSticker />}
      </div>
      <p className={compact ? 'mt-2 text-[14.5px] leading-snug' : 'mt-4 max-w-[640px] text-lg leading-relaxed'} style={{ color: 'var(--ink2)' }}>
        Quick quiz games built from the questions you already revise. Play against bots on your own, with your own settings.
      </p>

      {tryFree && (
        <div className={`${compact ? 'mt-5' : 'mt-8 max-w-[760px]'} rounded-[14px] p-4`} style={{ background: 'var(--accs)', border: '1px solid var(--acc)' }}>
          <p className="m-0 text-[14.5px] leading-snug" style={{ color: 'var(--ink)' }}>
            Try {GAMES[tryFree].title} free, no account needed.{' '}
            <Link to="/account" style={{ color: 'var(--accd)', fontWeight: 600 }}>
              Make a free account
            </Link>{' '}
            to play every game and make your answers count towards your revision.
          </p>
        </div>
      )}

      {(anyOut || isAdmin) && !guest && (
        <div className={compact ? 'mt-5' : 'mt-8 max-w-[760px]'}>
          <ReviewsSetting userId={userId} compact={compact} />
        </div>
      )}

      <div className={`${compact ? 'mt-5 gap-3' : 'mt-6 max-w-[760px] gap-3.5'} grid grid-cols-1 ${compact ? '' : 'md:grid-cols-2'}`}>
        {GAME_ORDER.filter((id) => anyOut || isAdmin || id === 'sprint').map((id) => {
          const game = GAMES[id];
          const needsAccount = guest && RELEASED.has(id) && id !== tryFree;
          const playable = canPlay(id, isAdmin) && !needsAccount;
          const testing = playable && !RELEASED.has(id);
          return (
            <div key={id} className="flex flex-col gap-3 rounded-[14px] p-4" style={{ background: 'var(--sf)', border: '1px solid var(--line)' }}>
              <div className="flex items-center gap-3.5">
                <GameIcon id={id} size={compact ? 52 : 60} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span style={{ fontFamily: 'var(--font-display)', fontWeight: 500, fontSize: compact ? 19 : 21 }}>{game.title}</span>
                    {!RELEASED.has(id) && <ComingSoonSticker small />}
                  </div>
                  <div className="mt-1" style={{ font: '400 12px/1.3 var(--font-mono)', color: 'var(--ink3)' }}>
                    {game.players}
                  </div>
                </div>
              </div>
              <p className="m-0 text-[14px] leading-snug" style={{ color: 'var(--ink2)' }}>
                {game.tagline}
              </p>
              {playable && onOpen && (
                <button
                  type="button"
                  onClick={() => onOpen(id)}
                  className="min-h-[44px] rounded-[12px] border-0"
                  style={{ font: '600 15px/1 var(--font-ui)', background: 'var(--acc-fill)', color: 'var(--onacc)' }}
                >
                  {testing ? 'Play (admin test)' : id === tryFree ? 'Play free' : 'Play'}
                </button>
              )}
              {needsAccount && (
                <Link
                  to="/account"
                  className="grid min-h-[44px] place-items-center rounded-[12px] no-underline"
                  style={{ font: '600 15px/1 var(--font-ui)', border: '1px solid var(--line)', color: 'var(--ink)' }}
                >
                  Free account needed
                </Link>
              )}
            </div>
          );
        })}
      </div>

      {!anyOut && (
        <p className={compact ? 'mt-5 text-[13.5px] leading-snug' : 'mt-6 max-w-[640px] text-[15px] leading-relaxed'} style={{ color: 'var(--ink3)' }}>
          Want to try it before it's out?{' '}
          <a href={INSTAGRAM_URL} target="_blank" rel="noreferrer" style={{ color: 'var(--accd)' }}>
            Message us on Instagram
          </a>{' '}
          to join the early testers.
        </p>
      )}
    </div>
  );
}
