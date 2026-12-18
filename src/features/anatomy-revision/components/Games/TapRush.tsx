import { useEffect, useMemo, useRef, useState } from 'react';
import { botAnswer, makePlayers } from '../../games/bots';
import { buildGamePool, type GameQuestion } from '../../games/pool';
import { gameAreas, ruleValue } from '../../games/settings';
import { RUSH_START, applyTap, type RushState } from '../../games/tapRush';
import { createRng } from '../../lib/rng';
import { GameTopBar, TimerBar, Verdict, useCountdown } from './play';
import { PlayerPiece } from './pieces';
import { QuestionCard, type CardAnswer } from './QuestionCard';
import type { GamePlayProps } from './types';

const REVEAL_MS = 1400;

/**
 * Tap Rush (concepts doc, game 3): a structure is named and you tap it on the
 * picture before time runs out. Right taps in a row raise the multiplier;
 * a miss resets it. Bots play the same rules on their own clocks.
 */
export function TapRush({ game, choices, content, entitledAreas, compact, credit, onFinish, onQuit }: GamePlayProps) {
  const total = ruleValue(game, choices, 'seconds');
  const wanted = ruleValue(game, choices, 'rounds');
  const questions = useMemo<GameQuestion[]>(
    () =>
      buildGamePool(content, {
        kinds: ['tap'],
        areas: gameAreas(choices.areas, entitledAreas),
        categories: choices.categories,
        allowedCategories: game.categories,
        entitledAreas,
        count: wanted,
      }),
    // Built once per game.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const players = useMemo(() => makePlayers(choices.bots, choices.botLevel), [choices.bots, choices.botLevel]);
  const rng = useMemo(() => createRng(), []);

  const [qi, setQi] = useState(0);
  const states = useRef<Record<string, RushState>>(Object.fromEntries(players.map((p) => [p.id, RUSH_START])));
  const [shown, setShown] = useState<Record<string, RushState>>(states.current);
  /** Bots that have tapped this round, right or not, for the dot on their piece. */
  const [tapped, setTapped] = useState<Record<string, boolean>>({});
  const [mine, setMine] = useState<{ correct: boolean; points: number; timedOut: boolean } | null>(null);
  const [closed, setClosed] = useState(false);
  const tally = useRef({ answered: 0, correct: 0, missed: new Map<string, string>() });
  const startedAt = useRef(Date.now());
  const timers = useRef<number[]>([]);
  const landed = useRef(new Set<string>());
  const question = questions[qi];

  const botPlan = useMemo(
    () => players.filter((p) => !p.you).map((p) => ({ player: p, ...botAnswer(p.level!, 'tap', total, rng) })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [qi],
  );

  const score = (id: string, correct: boolean, secondsLeft: number) => {
    const { state, points } = applyTap(states.current[id] ?? RUSH_START, correct, secondsLeft, total);
    states.current = { ...states.current, [id]: state };
    setShown(states.current);
    return points;
  };
  const landBot = (plan: (typeof botPlan)[number]) => {
    if (landed.current.has(plan.player.id)) return;
    landed.current.add(plan.player.id);
    score(plan.player.id, plan.correct, total - plan.seconds);
    setTapped((t) => ({ ...t, [plan.player.id]: plan.correct }));
  };

  useEffect(() => {
    startedAt.current = Date.now();
    landed.current = new Set();
    setTapped({});
    for (const plan of botPlan) timers.current.push(window.setTimeout(() => landBot(plan), plan.seconds * 1000));
    return () => {
      timers.current.forEach((t) => window.clearTimeout(t));
      timers.current = [];
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [botPlan]);

  const settle = (answer: CardAnswer | null, secondsLeft: number) => {
    if (closed || !question) return;
    setClosed(true);
    // Bots still looking tap now, at the times they would have.
    botPlan.forEach(landBot);
    const correct = answer?.correct ?? false;
    const points = score('you', correct, secondsLeft);
    setMine({ correct, points, timedOut: !answer });
    if (answer) {
      tally.current.answered++;
      if (correct) tally.current.correct++;
      credit(question.source, correct, { selectedAnswer: answer.selectedAnswer, correctAnswer: answer.correctAnswer, durationMs: Date.now() - startedAt.current });
    }
    if (!correct) tally.current.missed.set(question.structureId, content.structuresById.get(question.structureId)?.name ?? question.structureId);
    timers.current.push(window.setTimeout(next, REVEAL_MS));
  };

  const left = useCountdown(total, qi, () => settle(null, 0), closed);

  const next = () => {
    if (qi + 1 >= questions.length) {
      const s = states.current;
      onFinish({
        standings: players.map((p) => ({ player: p, score: s[p.id]?.score ?? 0 })).sort((a, b) => b.score - a.score || (a.player.you ? -1 : 1)),
        unit: 'pts',
        answered: tally.current.answered,
        correct: tally.current.correct,
        missed: [...tally.current.missed].map(([structureId, name]) => ({ structureId, name })),
      });
      return;
    }
    setQi((i) => i + 1);
    setMine(null);
    setClosed(false);
  };

  if (!question) {
    return (
      <div className="flex flex-col gap-4">
        <GameTopBar title={game.name} onQuit={onQuit} />
        <p style={{ color: 'var(--ink2)' }}>No pictures to tap match these choices. Change the settings and try again.</p>
      </div>
    );
  }

  const you = shown.you ?? RUSH_START;
  const ranked = [...players].sort((a, b) => (shown[b.id]?.score ?? 0) - (shown[a.id]?.score ?? 0));
  const hot = you.multiplier > 1;

  return (
    <div className={`flex flex-col ${compact ? 'gap-3' : 'mx-auto max-w-[880px] gap-5'}`}>
      <GameTopBar title={game.name} status={`${qi + 1} of ${questions.length}`} onQuit={onQuit} />

      <div className="flex items-center gap-3">
        <div
          className="flex flex-none items-center rounded-[12px] px-3 py-2"
          style={{ background: hot ? 'var(--accs)' : 'var(--sf)', border: `1px solid ${hot ? 'var(--acc)' : 'var(--line)'}` }}
        >
          <span className="sr-only">Multiplier </span>
          <span style={{ font: `600 ${compact ? 22 : 28}px/1 var(--font-display)`, color: hot ? 'var(--accd)' : 'var(--ink)' }}>×{you.multiplier}</span>
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="tabular-nums" style={{ font: `600 ${compact ? 18 : 22}px/1.1 var(--font-ui)` }}>
            {you.score} <span style={{ color: 'var(--ink3)', fontWeight: 500, fontSize: 13 }}>pts</span>
          </span>
          <span className="text-[12.5px]" style={{ color: 'var(--ink3)' }}>
            {you.streak > 0 ? `${you.streak} in a row` : 'Tap right to build a streak'}
          </span>
        </div>
      </div>

      {players.length > 1 && (
        <ol className="m-0 flex list-none gap-3 overflow-x-auto p-0" aria-label="Scores">
          {ranked.map((p) => (
            <li key={p.id} className="flex flex-none items-center gap-1.5">
              <span className="relative">
                <PlayerPiece piece={p.piece} you={p.you} size={22} title={p.name} />
                {!p.you && p.id in tapped && (
                  <span
                    aria-hidden="true"
                    className="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full"
                    style={{ background: tapped[p.id] ? 'var(--acc)' : 'var(--acc2)', border: '1.5px solid var(--pg)' }}
                  />
                )}
              </span>
              <span className="tabular-nums text-[12.5px]" style={{ color: p.you ? 'var(--ink)' : 'var(--ink2)', fontWeight: p.you ? 600 : 400 }}>
                <span className="sr-only">{p.name}: </span>
                {shown[p.id]?.score ?? 0}
              </span>
            </li>
          ))}
        </ol>
      )}

      <TimerBar left={left} total={total} />
      <QuestionCard question={question} content={content} compact={compact} closed={closed} onAnswer={(a) => settle(a, left)} />
      <Verdict tone={!mine ? 'plain' : mine.correct ? 'right' : 'wrong'}>
        {!mine ? '' : mine.correct ? `Right! +${mine.points}.` : mine.timedOut ? 'Time’s up. Multiplier back to ×1.' : 'Missed. Multiplier back to ×1.'}
      </Verdict>
    </div>
  );
}
