import { useEffect, useMemo, useRef, useState } from 'react';
import { botAnswer, makePlayers } from '../../games/bots';
import { buildGamePool, type GameQuestion } from '../../games/pool';
import { gameAreas, ruleValue } from '../../games/settings';
import { createRng } from '../../lib/rng';
import { GameTopBar, TimerBar, Verdict, useCountdown } from './play';
import { QuestionCard, type CardAnswer } from './QuestionCard';
import { Track } from './Track';
import type { GamePlayProps } from './types';

/** A right answer moves you 2 m, plus up to 2 m more for speed. */
export function sprintGain(correct: boolean, secondsLeft: number, total: number): number {
  if (!correct) return 0;
  return 2 + Math.round(Math.max(0, Math.min(1, secondsLeft / total)) * 2);
}

const REVEAL_MS = 2200;

/**
 * Sprint Lane (concepts doc, game 1): everyone gets the same question; a
 * right answer moves your piece forward and a quick one further. Bots answer
 * at their own pace while you think, so you see them move.
 */
export function SprintLane({ game, choices, content, entitledAreas, compact, credit, onFinish, onQuit }: GamePlayProps) {
  const total = ruleValue(game, choices, 'seconds');
  const wanted = ruleValue(game, choices, 'questions');
  const questions = useMemo<GameQuestion[]>(
    () =>
      buildGamePool(content, {
        kinds: choices.kinds,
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
  const finish = Math.max(8, questions.length * 3);
  const rng = useMemo(() => createRng(), []);

  const [qi, setQi] = useState(0);
  const [distance, setDistance] = useState<Record<string, number>>({});
  const [gained, setGained] = useState<Record<string, number>>({});
  const [mine, setMine] = useState<{ correct: boolean; gain: number; timedOut: boolean } | null>(null);
  const distanceRef = useRef<Record<string, number>>({});
  const [closed, setClosed] = useState(false);
  const tally = useRef({ answered: 0, correct: 0, missed: new Map<string, string>() });
  const startedAt = useRef(Date.now());
  const timers = useRef<number[]>([]);
  const question = questions[qi];

  // This question's bot answers, decided up front so they land on their own clocks.
  const botPlan = useMemo(
    () => players.filter((p) => !p.you).map((p) => ({ player: p, ...botAnswer(p.level!, question?.kind ?? 'choice', total, rng) })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [qi],
  );
  const landed = useRef(new Set<string>());

  const move = (id: string, gain: number) => {
    distanceRef.current = { ...distanceRef.current, [id]: (distanceRef.current[id] ?? 0) + gain };
    setDistance(distanceRef.current);
    setGained((g) => ({ ...g, [id]: gain }));
  };

  useEffect(() => {
    startedAt.current = Date.now();
    landed.current = new Set();
    setGained({});
    for (const plan of botPlan) {
      timers.current.push(
        window.setTimeout(() => {
          landed.current.add(plan.player.id);
          move(plan.player.id, sprintGain(plan.correct, total - plan.seconds, total));
        }, plan.seconds * 1000),
      );
    }
    return () => {
      timers.current.forEach((t) => window.clearTimeout(t));
      timers.current = [];
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [botPlan]);

  const settle = (answer: CardAnswer | null, secondsLeft: number) => {
    if (closed || !question) return;
    setClosed(true);
    // Bots still thinking answer now, at the times they would have.
    for (const plan of botPlan) {
      if (!landed.current.has(plan.player.id)) {
        landed.current.add(plan.player.id);
        move(plan.player.id, sprintGain(plan.correct, total - plan.seconds, total));
      }
    }
    const correct = answer?.correct ?? false;
    const gain = sprintGain(correct, secondsLeft, total);
    setMine({ correct, gain, timedOut: !answer });
    if (gain > 0) move('you', gain);
    if (answer) {
      tally.current.answered++;
      if (correct) tally.current.correct++;
      credit(question.source, correct, { selectedAnswer: answer.selectedAnswer, correctAnswer: answer.correctAnswer, durationMs: Date.now() - startedAt.current });
      if (!correct) tally.current.missed.set(question.structureId, content.structuresById.get(question.structureId)?.name ?? question.structureId);
    }
    timers.current.push(window.setTimeout(next, REVEAL_MS));
  };

  const left = useCountdown(total, qi, () => settle(null, 0), closed);

  const next = () => {
    if (qi + 1 >= questions.length) {
      const d = distanceRef.current;
      const standings = players
        .map((p) => ({ player: p, score: d[p.id] ?? 0 }))
        .sort((a, b) => b.score - a.score || (a.player.you ? -1 : 1));
      onFinish({
        standings,
        unit: 'm',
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
        <p style={{ color: 'var(--ink2)' }}>No questions match these choices. Change the settings and try again.</p>
      </div>
    );
  }

  return (
    <div className={`flex flex-col ${compact ? 'gap-4' : 'mx-auto max-w-[880px] gap-6'}`}>
      <GameTopBar title={game.name} status={`${qi + 1} of ${questions.length}`} onQuit={onQuit} />
      <div className="rounded-[14px] p-3" style={{ background: 'var(--sf)', border: '1px solid var(--line)' }}>
        <Track players={players} distance={distance} finish={finish} gained={gained} compact={compact} />
      </div>
      <TimerBar left={left} total={total} />
      <QuestionCard
        question={question}
        content={content}
        compact={compact}
        closed={closed}
        onAnswer={(a) => settle(a, left)}
      />
      <Verdict tone={!mine ? 'plain' : mine.correct ? 'right' : 'wrong'}>
        {!mine ? '' : mine.correct ? `Right! +${mine.gain} m.` : mine.timedOut ? 'Time’s up. You stay where you are.' : 'Not this time. You stay where you are.'}
      </Verdict>
    </div>
  );
}
