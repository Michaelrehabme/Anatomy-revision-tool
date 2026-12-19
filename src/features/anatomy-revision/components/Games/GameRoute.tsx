import { useCallback, useMemo, useRef, useState, type ReactElement } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import type { AnatomyRepository } from '../../data/repository';
import type { AnatomyContent } from '../../hooks/useAnatomyContent';
import { useAdminEntry } from '../../hooks/useAdminEntry';
import type { Area } from '../../types/region';
import { GAME_ORDER, canPlay, guestGame, type GameId } from '../../lib/games/catalog';
import { hasSeenHowTo, loadReviewsMode, loadSettings, markHowToSeen, saveSettings, type GameSettings } from '../../lib/games/rules';
import { gameSessionSummary, recordGameAnswer, type GameAnswer } from '../../lib/games/recordAnswer';
import { AppShell } from '../shell/AppShell';
import { NavSidebar, type NavSection } from '../shell/NavSidebar';
import { MobileShell } from '../mobile/MobileShell';
import type { MobileTab } from '../mobile/MobileTabBar';
import { GameSetup } from './GameSetup';
import { GameResults } from './GameResults';
import { SprintLane } from './SprintLane';
import { PassThePatella } from './PassThePatella';
import { ClueLadder } from './ClueLadder';
import { TapRush } from './TapRush';
import { ThreeLives } from './ThreeLives';
import type { GameResult, PlayProps } from './types';

const PLAY: Record<GameId, (props: PlayProps) => ReactElement | null> = {
  sprint: SprintLane,
  patella: PassThePatella,
  clue: ClueLadder,
  tap: TapRush,
  lives: ThreeLives,
};

interface GameRouteProps {
  content: AnatomyContent;
  entitledAreas: Area[];
  repository: AnatomyRepository | null;
  userId: string | null;
  isDesktop: boolean;
  onNavigateSection: (section: NavSection) => void;
  onNavigateTab: (tab: MobileTab) => void;
  /** A visitor without an account, trying the one guest game: nothing saved. */
  guest?: boolean;
}

type Phase = 'setup' | 'play' | 'results';

/** /games/:gameId — setup, then the game against bots, then the results. */
export function GameRoute(props: GameRouteProps) {
  const { gameId } = useParams();
  const isAdmin = useAdminEntry();
  const id = GAME_ORDER.find((g) => g === gameId);
  if (!id || !canPlay(id, isAdmin) || (props.guest && id !== guestGame())) return <Navigate to="/games" replace />;
  return <GameFlow key={id} id={id} {...props} />;
}

function GameFlow({ id, content, entitledAreas, repository, userId, isDesktop, onNavigateSection, onNavigateTab, guest = false }: GameRouteProps & { id: GameId }) {
  const navigate = useNavigate();
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings(userId, id));
  const [showHowTo, setShowHowTo] = useState(() => !hasSeenHowTo(userId, id));
  const [phase, setPhase] = useState<Phase>('setup');
  const [round, setRound] = useState(0);
  const [result, setResult] = useState<GameResult | null>(null);
  const recorded = useRef(0);
  const sessionId = useRef('');
  const startedAt = useRef('');
  const reviews = loadReviewsMode(userId);

  const change = (next: GameSettings) => {
    setSettings(next);
    saveSettings(userId, id, next);
  };

  const areas = useMemo(() => {
    const picked = settings.filters.areas.filter((a) => entitledAreas.includes(a));
    return picked.length > 0 ? picked : entitledAreas;
  }, [settings.filters.areas, entitledAreas]);

  const start = () => {
    if (showHowTo) markHowToSeen(userId, id);
    setShowHowTo(false);
    sessionId.current = `game-${id}-${Date.now().toString(36)}`;
    startedAt.current = new Date().toISOString();
    recorded.current = 0;
    setRound((r) => r + 1);
    setResult(null);
    setPhase('play');
    window.scrollTo?.(0, 0);
  };

  const onAnswer = useCallback(
    (answer: GameAnswer, fast: boolean) => {
      if (guest || !repository || !userId) return;
      const mode = loadReviewsMode(userId);
      recorded.current += 1;
      recordGameAnswer(repository, userId, sessionId.current, answer, mode, fast).catch((err) =>
        console.error('Could not count a game answer towards reviews:', err),
      );
    },
    [guest, repository, userId],
  );

  const onFinish = useCallback((r: GameResult) => {
    // A finished game counts as a day studied, so it keeps the streak going (owner, 19 Dec 2026).
    if (!guest && repository && userId && r.answered > 0) {
      repository
        .saveSessionSummary(gameSessionSummary(sessionId.current, userId, startedAt.current, r.answered, r.correct))
        .catch((err) => console.error('Could not save the game for the streak:', err));
    }
    setResult(r);
    setPhase('results');
    window.scrollTo?.(0, 0);
  }, [guest, repository, userId]);

  const toHub = () => navigate('/games');
  const toSetup = () => setPhase('setup');

  const Play = PLAY[id];
  const body =
    phase === 'play' ? (
      <Play
        key={round}
        settings={settings}
        content={content}
        areas={areas}
        entitledAreas={entitledAreas}
        onAnswer={onAnswer}
        onFinish={onFinish}
        onQuit={toSetup}
      />
    ) : phase === 'results' && result ? (
      <GameResults
        id={id}
        result={result}
        reviews={reviews}
        recorded={!guest && recorded.current > 0 && !!userId}
        guest={guest}
        onAgain={start}
        onSettings={toSetup}
        onHub={toHub}
      />
    ) : (
      <GameSetup
        id={id}
        settings={settings}
        onChange={change}
        entitledAreas={entitledAreas}
        showHowTo={showHowTo}
        onToggleHowTo={() => setShowHowTo((s) => !s)}
        onStart={start}
        onBack={toHub}
        compact={!isDesktop}
      />
    );

  if (isDesktop) {
    return (
      <AppShell sidebar={<NavSidebar active="games" onNavigate={onNavigateSection} />}>
        <div className="mx-auto w-full max-w-[880px] px-12 pt-12 pb-12">{body}</div>
      </AppShell>
    );
  }
  return (
    <MobileShell tabs={phase === 'play' ? undefined : { active: 'today', onNavigate: onNavigateTab }}>
      <div className="flex flex-col px-5 pt-4 pb-7">{body}</div>
    </MobileShell>
  );
}
