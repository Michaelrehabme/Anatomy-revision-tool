import { useEffect, useMemo, useRef, useState } from 'react';
import { botAnswer, makePlayers, type Player } from '../../games/bots';
import { buildGamePool, type GameQuestion } from '../../games/pool';
import { gameAreas, ruleValue } from '../../games/settings';
import { applyRound, isOver, levelForRound, levelsFor, rankLives, roundsSurvived, type LevelInfo, type LivesPlayer } from '../../games/threeLives';
import { createRng } from '../../lib/rng';
import { GameTopBar, TimerBar, Verdict, useCountdown } from './play';
import { PlayerPiece } from './pieces';
import { QuestionCard, type CardAnswer } from './QuestionCard';
import type { GamePlayProps } from './types';

const REVEAL_MS = 2400;

function Heart({ full, size }: { full: boolean; size: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <path
        d="M12 20.5c-5.6-4.2-8.5-7.5-8.5-10.8A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 8.5 2.1c0 3.3-2.9 6.6-8.5 10.8z"
        fill={full ? 'var(--acc2)' : 'none'}
        stroke={full ? 'var(--acc2)' : 'var(--ink3)'}
        strokeWidth="1.8"
      />
    </svg>
  );
}

const levelKey = (l: LevelInfo) => `${l.kind}:${l.hints ?? ''}`;

/**
 * Three Lives (concepts doc, game 4): everyone answers the same question, a
 * wrong answer or running out of time costs a life, and the questions step up
 * a level every few rounds. The last player standing wins. Bots lose lives the
 * same way, so they drop out at realistic points.
 */
export function ThreeLives({ game, choices, content, entitledAreas, compact, credit, onFinish, onQuit }: GamePlayProps) {
  const total = ruleValue(game, choices, 'seconds');
  const startLives = ruleValue(game, choices, 'lives');
  const step = ruleValue(game, choices, 'step');
  const kinds = choices.kinds.length ? choices.kinds : game.defaultKinds;
  const levels = useMemo(() => levelsFor(kinds), [kinds]);

  // One pool per level, built once per game. Indexed by level key.
  const pools = useMemo(() => {
    const out = new Map<string, GameQuestion[]>();
    for (const level of levels) {
      out.set(
        levelKey(level),
        buildGamePool(content, {
          kinds: [level.kind],
          areas: gameAreas(choices.areas, entitledAreas),
          categories: choices.categories,
          allowedCategories: game.categories,
          entitledAreas,
          count: 40,
          typedHints: level.hints,
        }),
      );
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const used = useRef(new Map<string, number>());
  const asked = useRef(new Set<string>());

  /** The next question for a level: its own pool, else an easier level's, else any left. */
  const draw = (level: LevelInfo): { question: GameQuestion; level: LevelInfo } | null => {
    const at = levels.findIndex((l) => levelKey(l) === levelKey(level));
    const order = [...levels.slice(0, at + 1).reverse(), ...levels.slice(at + 1)];
    for (const l of order) {
      const pool = pools.get(levelKey(l)) ?? [];
      let i = used.current.get(levelKey(l)) ?? 0;
      while (i < pool.length && asked.current.has(pool[i].id)) i++;
      if (i < pool.length) {
        used.current.set(levelKey(l), i + 1);
        asked.current.add(pool[i].id);
        return { question: pool[i], level: l };
      }
    }
    return null;
  };

  const players = useMemo<Player[]>(() => makePlayers(choices.bots, choices.botLevel), [choices.bots, choices.botLevel]);
  const rng = useMemo(() => createRng(), []);
  const lives = useRef<LivesPlayer[]>(players.map((p) => ({ id: p.id, lives: startLives })));
  const [shownLives, setShownLives] = useState<LivesPlayer[]>(lives.current);

  const [round, setRound] = useState(1);
  const [current, setCurrent] = useState(() => draw(levelForRound(1, step, kinds)));
  const [closed, setClosed] = useState(false);
  const [outcome, setOutcome] = useState<{ correct: boolean; timedOut: boolean; lost: string[]; spared: boolean } | null>(null);
  const [levelUp, setLevelUp] = useState<LevelInfo | null>(null);
  const tally = useRef({ answered: 0, correct: 0, missed: new Map<string, string>() });
  const startedAt = useRef(Date.now());
  const timers = useRef<number[]>([]);

  useEffect(() => {
    startedAt.current = Date.now();
  }, [round]);
  useEffect(
    () => () => {
      timers.current.forEach((t) => window.clearTimeout(t));
      timers.current = [];
    },
    [],
  );

  const finish = (roundsPlayed: number) => {
    const byId = new Map(players.map((p) => [p.id, p]));
    const ranked = rankLives(lives.current);
    onFinish({
      standings: ranked.map((l) => ({
        player: byId.get(l.id)!,
        score: roundsSurvived(l, roundsPlayed),
        detail: l.outRound === undefined ? `still standing, ${l.lives} ${l.lives === 1 ? 'life' : 'lives'}` : `out in round ${l.outRound}`,
      })),
      unit: 'rounds',
      answered: tally.current.answered,
      correct: tally.current.correct,
      missed: [...tally.current.missed].map(([structureId, name]) => ({ structureId, name })),
    });
  };

  const settle = (answer: CardAnswer | null) => {
    if (closed || !current) return;
    setClosed(true);
    const { question } = current;
    const correct = answer?.correct ?? false;
    const wrong = new Set<string>();
    if (!correct) wrong.add('you');
    for (const p of players) {
      if (p.you || lives.current.find((l) => l.id === p.id)?.outRound !== undefined) continue;
      if (!botAnswer(p.level!, question.kind, total, rng).correct) wrong.add(p.id);
    }
    const result = applyRound(lives.current, wrong, round);
    lives.current = result.players;
    setShownLives(result.players);
    setOutcome({ correct, timedOut: !answer, lost: result.lost, spared: result.spared });
    if (answer) {
      tally.current.answered++;
      if (correct) tally.current.correct++;
      credit(question.source, correct, { selectedAnswer: answer.selectedAnswer, correctAnswer: answer.correctAnswer, durationMs: Date.now() - startedAt.current });
      if (!correct) tally.current.missed.set(question.structureId, content.structuresById.get(question.structureId)?.name ?? question.structureId);
    }
    timers.current.push(window.setTimeout(advance, REVEAL_MS));
  };

  const advance = () => {
    if (isOver(lives.current, 'you', round)) return finish(round);
    const nextRound = round + 1;
    const wantLevel = levelForRound(nextRound, step, kinds);
    const nextQ = draw(wantLevel);
    if (!nextQ) return finish(round);
    setLevelUp(current && levelKey(nextQ.level) !== levelKey(current.level) && levels.indexOf(nextQ.level) > levels.indexOf(current.level) ? nextQ.level : null);
    setCurrent(nextQ);
    setRound(nextRound);
    setOutcome(null);
    setClosed(false);
  };

  const left = useCountdown(total, round, () => settle(null), closed);

  if (!current) {
    return (
      <div className="flex flex-col gap-4">
        <GameTopBar title={game.name} onQuit={onQuit} />
        <p style={{ color: 'var(--ink2)' }}>No questions match these choices. Change the settings and try again.</p>
      </div>
    );
  }

  const nameOf = (id: string) => players.find((p) => p.id === id)?.name ?? id;
  const youLost = outcome?.lost.includes('you');
  const botsLost = outcome?.lost.filter((id) => id !== 'you') ?? [];
  const youOut = shownLives.find((l) => l.id === 'you')?.outRound !== undefined;
  const verdict = !outcome
    ? ''
    : [
        outcome.spared
          ? 'Everyone left missed it, so nobody loses a life this round.'
          : outcome.correct
            ? 'Right.'
            : youOut
              ? 'That was your last life. You’re out.'
              : `${outcome.timedOut ? 'Time’s up.' : 'Not this time.'}${youLost ? ' You lose a life.' : ''}`,
        !outcome.spared && botsLost.length ? `${botsLost.length === 1 ? nameOf(botsLost[0]) : `${botsLost.length} bots`} lost a life.` : '',
      ]
        .filter(Boolean)
        .join(' ');

  return (
    <div className={`flex flex-col ${compact ? 'gap-3' : 'mx-auto max-w-[880px] gap-5'}`}>
      <GameTopBar title={game.name} status={`Round ${round}`} onQuit={onQuit} />

      <div className="flex flex-wrap items-baseline gap-x-2" role="status" aria-live="polite">
        <span style={{ font: '600 12px/1 var(--font-mono)', letterSpacing: '.08em', textTransform: 'uppercase', color: 'var(--ink3)' }}>Level</span>
        <span style={{ font: `500 ${compact ? 17 : 20}px/1.2 var(--font-display)` }}>
          {current.level.label}, {current.level.asks}
        </span>
        {levelUp && (
          <span className="rounded-full px-2 py-0.5 text-[12.5px]" style={{ background: 'var(--accs)', color: 'var(--accd)', border: '1px solid var(--acc)' }}>
            Level up
          </span>
        )}
      </div>

      <ul className={`m-0 flex list-none flex-wrap p-0 ${compact ? 'gap-x-3 gap-y-1.5' : 'gap-x-4 gap-y-2'}`} aria-label="Players and lives">
        {players.map((p) => {
          const l = shownLives.find((x) => x.id === p.id)!;
          const out = l.outRound !== undefined;
          const justLost = outcome?.lost.includes(p.id);
          return (
            <li key={p.id} className="flex items-center gap-1.5" style={{ opacity: out ? 0.4 : 1 }}>
              <PlayerPiece piece={p.piece} you={p.you} size={compact ? 22 : 28} title={p.name} />
              {!compact && <span className="text-[13px]" style={{ color: p.you ? 'var(--ink)' : 'var(--ink2)', fontWeight: p.you ? 600 : 400 }}>{p.name}</span>}
              <span className="flex items-center" style={{ outline: justLost ? '1.5px solid var(--acc2)' : undefined, borderRadius: 6, padding: '0 2px' }}>
                {Array.from({ length: startLives }, (_, i) => (
                  <Heart key={i} full={i < l.lives} size={compact ? 12 : 14} />
                ))}
              </span>
              <span className="sr-only">
                {p.name}: {out ? 'out' : `${l.lives} ${l.lives === 1 ? 'life' : 'lives'}`}
              </span>
            </li>
          );
        })}
      </ul>

      <TimerBar left={left} total={total} />
      <QuestionCard question={current.question} content={content} compact={compact} closed={closed} onAnswer={settle} />
      <Verdict tone={!outcome ? 'plain' : outcome.correct || outcome.spared ? 'right' : 'wrong'}>{verdict}</Verdict>
    </div>
  );
}
