import { Suspense, useCallback, useRef, useState, type ReactNode } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import type { AnatomyRepository } from '../../data/repository';
import type { AnatomyContent } from '../../hooks/useAnatomyContent';
import { GAMES_BY_ID, GUEST_AREA, guestGame, isGameId, isPlayable, type GameId } from '../../games/catalog';
import { creditGameAnswer } from '../../games/reviewCredit';
import { getGameChoices, getReviewCreditMode, hasSeenHowTo, markHowToSeen, saveGameChoices, type GameChoices } from '../../games/settings';
import type { RevisionQuestion } from '../../types/question';
import type { Area } from '../../types/region';
import { AppShell } from '../shell/AppShell';
import { NavSidebar, type NavSection } from '../shell/NavSidebar';
import { MobileShell } from '../mobile/MobileShell';
import type { MobileTab } from '../mobile/MobileTabBar';
import { GameResults } from './GameResults';
import { GameSetup } from './GameSetup';
import { HowToPlay } from './HowToPlay';
import { GAME_MODULES } from './registry';
import type { AnswerExtra, GameResult } from './types';

type Phase = 'setup' | 'play' | 'results';

interface GameRouteProps {
  isDesktop: boolean;
  content: AnatomyContent;
  entitledAreas: readonly Area[];
  repository: AnatomyRepository | null;
  userId: string | null;
  onNavigateSection: (section: NavSection) => void;
  onNavigateTab: (tab: MobileTab) => void;
  /** No account: only the guest game, one region, nothing saved. */
  guest?: boolean;
  onSignUp?: () => void;
}

/**
 * /games/:gameId: one game from setup to results. A game not yet released
 * sends the player back to the Games page, so a shared link can't open one early.
 */
export function GameRoute(props: GameRouteProps) {
  const { gameId } = useParams();
  if (!isGameId(gameId) || !isPlayable(gameId)) return <Navigate to="/games" replace />;
  if (props.guest) {
    if (gameId !== guestGame()) return <Navigate to="/games" replace />;
    // One region, the free one they already picked on this device if any. Nothing saved: no repository, no user.
    const areas: readonly Area[] = props.entitledAreas.length ? [props.entitledAreas[0]] : [GUEST_AREA];
    return <GameFlow key={gameId} gameId={gameId} {...props} entitledAreas={areas} repository={null} userId={null} />;
  }
  return <GameFlow key={gameId} gameId={gameId} {...props} />;
}

function GameFlow({ gameId, isDesktop, content, entitledAreas, repository, userId, onNavigateSection, onNavigateTab, guest, onSignUp }: GameRouteProps & { gameId: GameId }) {
  const game = GAMES_BY_ID.get(gameId)!;
  const navigate = useNavigate();
  const compact = !isDesktop;
  const [phase, setPhase] = useState<Phase>('setup');
  const [choices, setChoices] = useState<GameChoices>(() => getGameChoices(gameId, userId));
  const [howTo, setHowTo] = useState<'first' | 'asked' | null>(null);
  const [result, setResult] = useState<GameResult | null>(null);
  const [round, setRound] = useState(0);
  const sessionId = useRef('');
  // Read each render: the setting lives on the Games page and can change between games.
  const creditMode = getReviewCreditMode(userId);

  const credit = useCallback(
    (question: RevisionQuestion, correct: boolean, extra?: AnswerExtra) => {
      if (!repository || !userId) return;
      void creditGameAnswer(repository, userId, question, correct, {
        mode: getReviewCreditMode(userId),
        pushOnly: game.pushOnly,
        sessionId: sessionId.current,
        ...extra,
      });
    },
    [repository, userId, game.pushOnly],
  );

  const begin = () => {
    sessionId.current = `game-${gameId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setRound((r) => r + 1);
    setPhase('play');
  };
  const start = (picked: GameChoices, saveAsDefault: boolean) => {
    setChoices(picked);
    if (saveAsDefault) saveGameChoices(gameId, userId, picked);
    if (!hasSeenHowTo(gameId)) setHowTo('first');
    else begin();
  };
  const closeHowTo = () => {
    const first = howTo === 'first';
    markHowToSeen(gameId);
    setHowTo(null);
    if (first) begin();
  };

  const { Play } = GAME_MODULES[gameId];
  const body: ReactNode =
    phase === 'setup' ? (
      <GameSetup game={game} initial={choices} content={content} entitledAreas={entitledAreas} compact={compact} onStart={start} onHowTo={() => setHowTo('asked')} />
    ) : phase === 'play' ? (
      <Suspense fallback={<p style={{ color: 'var(--ink3)' }}>Loading the game…</p>}>
        <Play
          key={round}
          game={game}
          choices={choices}
          content={content}
          entitledAreas={entitledAreas}
          compact={compact}
          credit={credit}
          onFinish={(r) => {
            setResult(r);
            setPhase('results');
          }}
          onQuit={() => setPhase('setup')}
        />
      </Suspense>
    ) : result ? (
      <GameResults
        game={game}
        result={result}
        creditMode={creditMode}
        signedIn={!!userId && !!repository}
        compact={compact}
        onAgain={begin}
        onSettings={() => setPhase('setup')}
        onDone={() => navigate('/games')}
        onSignUp={guest ? onSignUp : undefined}
      />
    ) : null;

  const withHowTo = (
    <>
      {body}
      {howTo && <HowToPlay game={game} onClose={closeHowTo} closeLabel={howTo === 'first' ? 'Start game' : 'Got it'} />}
    </>
  );

  if (isDesktop) {
    return (
      <AppShell sidebar={<NavSidebar active="games" onNavigate={onNavigateSection} />}>
        <div className={phase === 'play' ? 'px-10 pt-8 pb-10' : 'px-16 pt-[72px] pb-12'}>
          {phase === 'setup' && (
            <button type="button" onClick={() => navigate('/games')} className="mb-6 p-0" style={{ color: 'var(--ink3)', font: '500 14px/1 var(--font-ui)' }}>
              ← Games
            </button>
          )}
          {withHowTo}
        </div>
      </AppShell>
    );
  }
  return (
    <MobileShell tabs={phase === 'play' ? undefined : { active: 'today', onNavigate: onNavigateTab }}>
      <div className={phase === 'play' ? 'flex min-h-full flex-col px-4 pt-3 pb-6' : 'flex flex-col px-6.5 pt-4.5 pb-7.5'}>
        {phase === 'setup' && (
          <button type="button" onClick={() => navigate('/games')} className="mb-4 min-h-[40px] self-start p-0" style={{ color: 'var(--ink3)', font: '500 14px/1 var(--font-ui)' }}>
            ← Games
          </button>
        )}
        {withHowTo}
      </div>
    </MobileShell>
  );
}
