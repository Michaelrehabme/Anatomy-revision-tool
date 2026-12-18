import { useEffect, useMemo, useRef, useState } from 'react';
import { createRng } from '../../lib/rng';
import { botAnswer, makeBots } from '../../lib/games/bots';
import { buildGameQuestions } from '../../lib/games/questions';
import { ruleValue } from '../../lib/games/rules';
import { ChoiceQuestion, TimerBar, eyebrow, mono, useAfter, useCountdown, type Standing } from './gameUi';
import { placeLine, rankOf, type PlayProps } from './types';
import { NotEnough } from './NotEnough';

/**
 * Sprint Lane: everyone gets the same question; a right answer moves you on,
 * a quick right answer further. First to the line, or furthest when the
 * questions run out, wins.
 */
const REVEAL_MS = 1600;

export function SprintLane({ settings, content, areas, entitledAreas, onAnswer, onFinish, onQuit }: PlayProps) {
  const lane = Number(ruleValue(settings, 'sprint', 'lane'));
  const seconds = Number(ruleValue(settings, 'sprint', 'seconds'));
  const speedBonus = ruleValue(settings, 'sprint', 'speedBonus') === 'on';
  const limitMs = seconds * 1000;
  const goal = Math.round(lane * (speedBonus ? 2.6 : 2));

  const seed = useRef(Date.now()).current;
  const rng = useMemo(() => createRng(seed), [seed]);
  const questions = useMemo(
    () => buildGameQuestions(content, entitledAreas, { ...settings.filters, areas }, 'choice', lane, seed),
    [content, entitledAreas, settings.filters, areas, lane, seed],
  );
  const bots = useMemo(() => makeBots(settings.bots, settings.botLevel, rng), [settings.bots, settings.botLevel, rng]);

  const [index, setIndex] = useState(0);
  const [dist, setDist] = useState<Record<string, number>>({});
  const [revealed, setRevealed] = useState(false);
  const [gain, setGain] = useState<Record<string, number>>({});
  const [tally, setTally] = useState({ answered: 0, correct: 0 });
  const startedAt = useRef(Date.now());
  const after = useAfter();
  const question = questions[index];
  const left = useCountdown(limitMs, index, revealed);

  const points = (correct: boolean, ms: number) => (correct ? 2 + (speedBonus ? Math.round(2 * Math.max(0, 1 - ms / limitMs)) : 0) : 0);

  const settle = (you: { correct: boolean; ms: number }) => {
    if (revealed || !question) return;
    setRevealed(true);
    const moves: Record<string, number> = { you: points(you.correct, you.ms) };
    for (const b of bots) {
      const a = botAnswer(b.level, question.difficulty, limitMs, rng);
      moves[b.id] = points(a.correct, a.ms);
    }
    const next = Object.fromEntries(['you', ...bots.map((b) => b.id)].map((id) => [id, Math.min(goal, (dist[id] ?? 0) + moves[id])]));
    setGain(moves);
    setDist(next);
    const t = { answered: tally.answered + 1, correct: tally.correct + (you.correct ? 1 : 0) };
    setTally(t);
    after(REVEAL_MS, () => {
      const someoneHome = Object.values(next).some((d) => d >= goal);
      if (someoneHome || index + 1 >= questions.length) finish(next, t);
      else {
        setRevealed(false);
        setGain({});
        setIndex(index + 1);
        startedAt.current = Date.now();
      }
    });
  };

  useEffect(() => {
    if (left === 0 && !revealed) settle({ correct: false, ms: limitMs });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left]);

  const finish = (d: Record<string, number>, t: { answered: number; correct: number }) => {
    const standings: Standing[] = [
      { id: 'you', name: 'You', isYou: true, score: d.you ?? 0 },
      ...bots.map((b) => ({ id: b.id, name: b.name, isYou: false, score: d[b.id] ?? 0 })),
    ];
    const rank = rankOf(standings);
    onFinish({
      headline: placeLine(rank, standings.length),
      line: `${t.correct} of ${t.answered} right. The finish line was ${goal} steps away.`,
      standings,
      unit: 'steps',
      ...t,
    });
  };

  if (questions.length < 3) return <NotEnough onBack={onQuit} />;
  if (!question) return null;

  const racers = [{ id: 'you', name: 'You', you: true }, ...bots.map((b) => ({ id: b.id, name: b.name, you: false }))];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <span style={eyebrow}>
          Question {index + 1} of {questions.length}
        </span>
        <button type="button" onClick={onQuit} className="border-0 bg-transparent p-0 underline" style={{ ...mono(12.5), color: 'var(--ink3)' }}>
          Leave game
        </button>
      </div>

      <div className="flex flex-col gap-2 rounded-[14px] p-3" style={{ background: 'var(--sf)', border: '1px solid var(--line)' }} aria-label="The race">
        {racers.map((r) => {
          const pct = ((dist[r.id] ?? 0) / goal) * 100;
          return (
            <div key={r.id} className="flex items-center gap-2">
              <span className="w-[86px] flex-none truncate sm:w-[150px]" style={{ font: `${r.you ? 600 : 400} 12.5px/1.2 var(--font-ui)`, color: r.you ? 'var(--accd)' : 'var(--ink2)' }} title={r.name}>
                {r.name}
              </span>
              <div className="relative h-7 flex-1 rounded-full" style={{ background: 'var(--pg)', border: '1px dashed var(--line)' }}>
                <div
                  className="absolute top-1/2 grid h-6 w-6 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full transition-[left] duration-700 ease-out motion-reduce:transition-none"
                  style={{ left: `calc(12px + (100% - 24px) * ${pct / 100})`, background: r.you ? 'var(--acc)' : 'var(--ink3)', color: 'var(--onacc)', ...mono(10, 600) }}
                >
                  {r.name.slice(0, 1)}
                </div>
                {revealed && (gain[r.id] ?? 0) > 0 && (
                  <span className="absolute -top-1 right-1" style={{ ...mono(11, 600), color: 'var(--accd)' }}>
                    +{gain[r.id]}
                  </span>
                )}
              </div>
              <span aria-hidden="true" className="h-7 w-1 flex-none rounded-full" style={{ background: 'var(--ink)' }} />
            </div>
          );
        })}
      </div>

      <TimerBar leftMs={revealed ? 0 : left} totalMs={limitMs} />

      <ChoiceQuestion
        question={question}
        imagesById={content.imagesById}
        locked={revealed}
        revealed={revealed}
        onAnswer={(correct, selected, correctText) => {
          const ms = Date.now() - startedAt.current;
          onAnswer({ question, correct, durationMs: ms, selectedAnswer: selected, correctAnswer: correctText }, true);
          settle({ correct, ms });
        }}
      />
    </div>
  );
}
