import { useEffect, useMemo, useRef, useState } from 'react';
import { createRng } from '../../lib/rng';
import { botAnswer, makeBots } from '../../lib/games/bots';
import { buildGameQuestions } from '../../lib/games/questions';
import { ruleValue } from '../../lib/games/rules';
import type { RevisionQuestion } from '../../types/question';
import type { Difficulty } from '../../types/structure';
import { ChoiceQuestion, TimerBar, eyebrow, mono, useAfter, useCountdown, type Standing } from './gameUi';
import { type PlayProps } from './types';
import { NotEnough } from './NotEnough';

/**
 * Three Lives: everyone answers the same question; a wrong answer or running
 * out of time costs a life. Questions step up from easy to hard every few
 * rounds. Last one standing wins.
 */
const REVEAL_MS = 1700;
const STEPS: Difficulty[] = ['easy', 'medium', 'hard'];
const POOL = 40;

export function ThreeLives({ settings, content, areas, entitledAreas, onAnswer, onFinish, onQuit }: PlayProps) {
  const startLives = Number(ruleValue(settings, 'lives', 'lives'));
  const stepEvery = Number(ruleValue(settings, 'lives', 'stepEvery'));
  const limitMs = Number(ruleValue(settings, 'lives', 'seconds')) * 1000;

  const seed = useRef(Date.now()).current;
  const rng = useMemo(() => createRng(seed), [seed]);
  const bots = useMemo(() => makeBots(settings.bots, settings.botLevel, rng), [settings.bots, settings.botLevel, rng]);
  // A chosen difficulty holds for the whole game; otherwise each step has its own pool.
  const pools = useMemo(() => {
    const filters = { ...settings.filters, areas };
    if (filters.difficulty) return { fixed: buildGameQuestions(content, entitledAreas, filters, 'choice', POOL * 2, seed) };
    return Object.fromEntries(STEPS.map((d, i) => [d, buildGameQuestions(content, entitledAreas, filters, 'choice', POOL, seed + i, d)])) as Record<string, RevisionQuestion[]>;
  }, [content, entitledAreas, settings.filters, areas, seed]);

  const used = useRef(new Set<string>());
  const pick = (round: number): RevisionQuestion | undefined => {
    const want = pools.fixed ? ['fixed'] : [STEPS[Math.min(2, Math.floor(round / stepEvery))], 'hard', 'medium', 'easy'];
    for (const key of want) {
      const q = (pools[key] ?? []).find((x) => !used.current.has(x.structureId + x.promptKind));
      if (q) {
        used.current.add(q.structureId + q.promptKind);
        return q;
      }
    }
    return undefined;
  };

  const [round, setRound] = useState(0);
  const [question, setQuestion] = useState<RevisionQuestion | undefined>(() => pick(0));
  const [lives, setLives] = useState<Record<string, number>>(() => Object.fromEntries(['you', ...bots.map((b) => b.id)].map((id) => [id, startLives])));
  const [rights, setRights] = useState<Record<string, number>>({});
  const [outRound, setOutRound] = useState<Record<string, number>>({});
  const [revealed, setRevealed] = useState(false);
  const [lost, setLost] = useState<string[]>([]);
  const startedAt = useRef(Date.now());
  const after = useAfter();
  const left = useCountdown(limitMs, round, revealed);

  const settle = (youCorrect: boolean) => {
    if (revealed || !question) return;
    setRevealed(true);
    const nextLives = { ...lives };
    const nextRights = { ...rights };
    const nextOut = { ...outRound };
    const lostNow: string[] = [];
    const results: [string, boolean][] = [['you', youCorrect], ...bots.filter((b) => lives[b.id] > 0).map((b) => [b.id, botAnswer(b.level, question.difficulty, limitMs, rng).correct] as [string, boolean])];
    for (const [id, ok] of results) {
      if (lives[id] <= 0) continue;
      if (ok) nextRights[id] = (nextRights[id] ?? 0) + 1;
      else {
        nextLives[id] -= 1;
        lostNow.push(id);
        if (nextLives[id] === 0) nextOut[id] = round + 1;
      }
    }
    setLives(nextLives);
    setRights(nextRights);
    setOutRound(nextOut);
    setLost(lostNow);
    after(REVEAL_MS, () => {
      const alive = Object.keys(nextLives).filter((id) => nextLives[id] > 0);
      const nextQ = pick(round + 1);
      const over = nextLives.you <= 0 || (bots.length > 0 && alive.length <= 1) || !nextQ;
      if (over) return finish(nextLives, nextRights, nextOut, round + 1);
      setQuestion(nextQ);
      setRound(round + 1);
      setRevealed(false);
      setLost([]);
      startedAt.current = Date.now();
    });
  };

  useEffect(() => {
    if (left === 0 && !revealed) {
      if (question) onAnswer({ question, correct: false, durationMs: limitMs }, false);
      settle(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left]);

  const finish = (l: Record<string, number>, r: Record<string, number>, out: Record<string, number>, rounds: number) => {
    // Survivors first, then by how long they lasted, then by right answers.
    const score = (id: string) => (l[id] > 0 ? 1000 : (out[id] ?? rounds) * 10) + (r[id] ?? 0);
    const detail = (id: string) => (l[id] > 0 ? `${l[id]} ${l[id] === 1 ? 'life' : 'lives'} left` : `out in round ${out[id]}`);
    const standings: Standing[] = [
      { id: 'you', name: 'You', isYou: true, score: r.you ?? 0, detail: detail('you') },
      ...bots.map((b) => ({ id: b.id, name: b.name, isYou: false, score: r[b.id] ?? 0, detail: detail(b.id) })),
    ];
    const order = [...standings].sort((a, b) => score(b.id) - score(a.id));
    const rank = order.findIndex((s) => s.isYou) + 1;
    onFinish({
      headline: bots.length === 0 ? `You lasted ${out.you ?? rounds} rounds` : rank === 1 ? 'Last one standing' : `${rank}${rank === 2 ? 'nd' : rank === 3 ? 'rd' : 'th'} of ${standings.length}`,
      line: `${r.you ?? 0} right answers before ${l.you > 0 ? 'the game ended' : 'your lives ran out'}.`,
      standings: order,
      keepOrder: true,
      unit: 'right',
      answered: rounds,
      correct: r.you ?? 0,
    });
  };

  const total = Object.values(pools).reduce((n, p) => n + p.length, 0);
  if (total < 3) return <NotEnough onBack={onQuit} />;
  if (!question) return null;
  const level = pools.fixed ? settings.filters.difficulty : STEPS[Math.min(2, Math.floor(round / stepEvery))];
  const hearts = (n: number) => '♥'.repeat(Math.max(0, n)) + '♡'.repeat(Math.max(0, startLives - n));

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <span style={eyebrow}>
          Round {round + 1} · {level === 'easy' ? 'Easy' : level === 'medium' ? 'Medium' : 'Hard'}
        </span>
        <button type="button" onClick={onQuit} className="border-0 bg-transparent p-0 underline" style={{ ...mono(12.5), color: 'var(--ink3)' }}>
          Leave game
        </button>
      </div>
      <div className="flex flex-wrap gap-2" aria-label="Lives">
        {[{ id: 'you', name: 'You' }, ...bots].map((p) => {
          const out = lives[p.id] <= 0;
          const you = p.id === 'you';
          return (
            <span
              key={p.id}
              className="flex items-center gap-2 rounded-full px-3 py-1.5"
              style={{ background: you ? 'var(--accs)' : 'var(--sf)', border: `1px solid ${lost.includes(p.id) ? 'var(--acc2)' : you ? 'var(--acc)' : 'var(--line)'}`, opacity: out ? 0.55 : 1 }}
            >
              <span style={{ font: `${you ? 600 : 400} 12.5px/1 var(--font-ui)`, color: 'var(--ink)' }}>{you ? 'You' : p.name.split(' · ')[0]}</span>
              <span aria-label={`${lives[p.id]} lives`} style={{ color: 'var(--acc2)', letterSpacing: 1 }}>
                {out ? 'out' : hearts(lives[p.id])}
              </span>
            </span>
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
          onAnswer({ question, correct, durationMs: Date.now() - startedAt.current, selectedAnswer: selected, correctAnswer: correctText }, false);
          settle(correct);
        }}
      />
    </div>
  );
}
