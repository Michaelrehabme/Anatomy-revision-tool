import { useState } from 'react';
import { GAMES, GAMES_BY_ID, RELEASED_GAMES, guestGame, listedGames, type GameId, type GameInfo } from '../../games/catalog';
import { GuestBanner } from './GuestBanner';
import { useGamesPreview } from '../../hooks/useGamesPreview';
import { REVIEW_CREDIT_LABELS, REVIEW_CREDIT_MODES, getReviewCreditMode, setReviewCreditMode, type ReviewCreditMode } from '../../games/settings';
import { ComingSoonSticker, INSTAGRAM_URL } from './GamesComingSoon';
import { GameIcon } from './GameIcon';
import { HowToPlay } from './HowToPlay';

/**
 * The Games page (concepts doc, "Games hub"): the one "Count towards my
 * reviews" setting at the top, then a card per game, Play or Coming soon,
 * each with How to play. Before any game is released it lists only the next
 * one, marked Coming soon, as the owner asked (18 Dec 2026); preview builds
 * list every game, playable.
 */
export function GamesHub({
  compact,
  userId,
  onPlay,
  guest = false,
  onSignUp,
}: {
  compact: boolean;
  userId: string | null;
  onPlay: (id: GameId) => void;
  /** No account: one game only, nothing saved, and our own sign-up banner. */
  guest?: boolean;
  onSignUp?: () => void;
}) {
  const { preview } = useGamesPreview();
  const taster = guest ? guestGame() : null;
  const listed = taster ? [{ game: GAMES_BY_ID.get(taster)!, playable: true }] : listedGames(RELEASED_GAMES, preview);
  const anyPlayable = listed.some((l) => l.playable);
  const noneReleased = RELEASED_GAMES.length === 0;
  const [howTo, setHowTo] = useState<GameInfo | null>(null);
  const [mode, setMode] = useState<ReviewCreditMode>(() => getReviewCreditMode(userId));
  const choose = (m: ReviewCreditMode) => {
    setMode(m);
    setReviewCreditMode(userId, m);
  };

  return (
    <div className="flex flex-col">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="m-0" style={{ fontFamily: 'var(--font-display)', fontWeight: 500, fontSize: compact ? 30 : 52, lineHeight: 1.02, letterSpacing: compact ? '-.02em' : '-.026em' }}>
          Games
        </h1>
        {noneReleased && <ComingSoonSticker />}
      </div>
      <p className={compact ? 'mt-2 text-[14.5px] leading-snug' : 'mt-4 max-w-[560px] text-lg leading-relaxed'} style={{ color: 'var(--ink2)' }}>
        Quick quiz games built from the questions you already revise. Play against bots on your own, or with your class.
      </p>
      {preview && noneReleased && !guest && (
        <p className="mt-3 max-w-[560px] rounded-[10px] px-3 py-2 text-[13.5px]" style={{ background: 'var(--accs)', color: 'var(--accd)' }}>
          Preview: every game is playable for you here. Students see only Sprint Lane, marked Coming soon, until a game is released.
        </p>
      )}

      {guest && taster && onSignUp && (
        <div className={compact ? 'mt-6' : 'mt-8'}>
          <GuestBanner compact={compact} onSignUp={onSignUp} />
        </div>
      )}

      {anyPlayable && !guest && (
        <fieldset className={`${compact ? 'mt-6' : 'mt-8 max-w-[560px]'} m-0 flex flex-col gap-2 rounded-[14px] p-4`} style={{ border: '1px solid var(--line)', background: 'var(--sf)' }}>
          <legend className="px-1" style={{ font: '600 12px/1 var(--font-mono)', letterSpacing: '.08em', textTransform: 'uppercase', color: 'var(--ink3)' }}>
            Count towards my reviews
          </legend>
          {REVIEW_CREDIT_MODES.map((m) => (
            <label key={m} className="flex min-h-[44px] cursor-pointer items-start gap-3 py-1">
              <input type="radio" name="game-review-credit" checked={mode === m} onChange={() => choose(m)} className="mt-1 h-4 w-4 flex-none" style={{ accentColor: 'var(--acc)' }} />
              <span className="flex flex-col">
                <span style={{ font: '500 15px/1.3 var(--font-ui)' }}>{REVIEW_CREDIT_LABELS[m].label}</span>
                <span className="text-[13px] leading-snug" style={{ color: 'var(--ink3)' }}>
                  {REVIEW_CREDIT_LABELS[m].detail}
                </span>
              </span>
            </label>
          ))}
          <span className="text-[12.5px] leading-snug" style={{ color: 'var(--ink3)' }}>
            Tap Rush only ever pushes back, so a rushed tap never brings a structure forward.
          </span>
        </fieldset>
      )}

      <ul className={`${compact ? 'mt-6' : 'mt-8 max-w-[560px]'} m-0 flex list-none flex-col gap-3 p-0`}>
        {listed.map(({ game, playable }) => (
          <li key={game.id} className={`${compact ? 'p-4' : 'p-6'} flex flex-col gap-4 rounded-[14px]`} style={{ background: 'var(--sf)', border: '1px solid var(--line)' }}>
            <div className="flex items-center gap-4">
              <GameIcon id={game.id} size={compact ? 56 : 72} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span style={{ fontFamily: 'var(--font-display)', fontWeight: 500, fontSize: compact ? 20 : 24 }}>{game.name}</span>
                  {!playable && <ComingSoonSticker small />}
                </div>
                <div className="mt-1" style={{ font: '400 12px/1.3 var(--font-mono)', color: 'var(--ink3)' }}>
                  {game.tagline}
                </div>
              </div>
            </div>
            <p className={compact ? 'm-0 text-[14px] leading-snug' : 'm-0 text-base leading-relaxed'} style={{ color: 'var(--ink2)' }}>
              {game.summary}
            </p>
            {playable && (
              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onPlay(game.id)}
                  className="min-h-[44px] rounded-[12px] px-6"
                  style={{ background: 'var(--acc-fill, var(--acc))', color: 'var(--onacc)', font: '600 15px/1 var(--font-ui)' }}
                  aria-label={`Play ${game.name}`}
                >
                  Play
                </button>
                <button type="button" onClick={() => setHowTo(game)} className="p-0 underline underline-offset-4" style={{ color: 'var(--accd)', font: '500 14.5px/1.2 var(--font-ui)' }}>
                  How to play
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>

      {listed.length < GAMES.length || noneReleased ? (
        <p className={compact ? 'mt-5 text-[13.5px] leading-snug' : 'mt-6 max-w-[560px] text-[15px] leading-relaxed'} style={{ color: 'var(--ink3)' }}>
          {noneReleased ? 'Want to try it before it’s out?' : 'More games are on the way. Want to try them early?'}{' '}
          <a href={INSTAGRAM_URL} target="_blank" rel="noreferrer" style={{ color: 'var(--accd)' }}>
            Message us on Instagram
          </a>{' '}
          to join the early testers.
        </p>
      ) : null}

      {howTo && <HowToPlay game={howTo} onClose={() => setHowTo(null)} />}
    </div>
  );
}
