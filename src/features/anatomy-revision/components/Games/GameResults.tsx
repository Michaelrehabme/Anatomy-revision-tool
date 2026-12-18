import { GAMES, type GameId } from '../../lib/games/catalog';
import type { ReviewsMode } from '../../lib/games/rules';
import { GameIcon } from './GameIcon';
import { PillButton, Scoreboard, display, eyebrow } from './gameUi';
import type { GameResult } from './types';

const REVIEW_NOTE: Record<ReviewsMode, string> = {
  both: 'Your answers have been added to your reviews.',
  back: 'Your right answers have moved those questions back in your reviews.',
  off: "This game didn't change your reviews.",
};

export function GameResults({ id, result, reviews, recorded, onAgain, onSettings, onHub }: { id: GameId; result: GameResult; reviews: ReviewsMode; recorded: boolean; onAgain: () => void; onSettings: () => void; onHub: () => void }) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-3">
        <GameIcon id={id} size={44} />
        <span style={eyebrow}>{GAMES[id].title}</span>
      </div>
      <h1 className="m-0" style={{ ...display(38), color: 'var(--ink)' }}>
        {result.headline}
      </h1>
      <p className="m-0 text-[15.5px] leading-relaxed" style={{ color: 'var(--ink2)' }}>
        {result.line}
        {recorded && ` ${REVIEW_NOTE[reviews]}`}
      </p>
      {result.standings.length > 1 && <Scoreboard rows={result.standings} unit={result.unit} keepOrder={result.keepOrder} />}
      <div className="flex flex-wrap gap-2.5">
        <PillButton primary onClick={onAgain}>
          Play again
        </PillButton>
        <PillButton onClick={onSettings}>Change settings</PillButton>
        <PillButton onClick={onHub}>All games</PillButton>
      </div>
    </div>
  );
}
