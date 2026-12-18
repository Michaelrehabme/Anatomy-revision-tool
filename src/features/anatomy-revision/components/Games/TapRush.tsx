import { useEffect, useMemo, useRef, useState } from 'react';
import { createRng } from '../../lib/rng';
import { botAnswer, makeBots } from '../../lib/games/bots';
import { buildGameQuestions } from '../../lib/games/questions';
import { ruleValue } from '../../lib/games/rules';
import type { AnatomyImageAsset } from '../../types/image';
import { HotspotImage } from '../LocateStructureSession/HotspotImage';
import { TimerBar, eyebrow, display, mono, useAfter, useCountdown, type Standing } from './gameUi';
import { placeLine, rankOf, type PlayProps } from './types';
import { NotEnough } from './NotEnough';

/**
 * Tap Rush: a structure is named; tap it on the picture before time runs out.
 * Right taps in a row raise a streak bonus; a wrong tap resets it.
 */
const REVEAL_MS = 1800;
const multiplier = (streak: number) => Math.min(2, 1 + streak * 0.25);
const roundPoints = (correct: boolean, ms: number, limitMs: number, streak: number) =>
  correct ? Math.round((10 + 5 * Math.max(0, 1 - ms / limitMs)) * multiplier(streak)) : 0;

export function TapRush({ settings, content, areas, entitledAreas, onAnswer, onFinish, onQuit }: PlayProps) {
  const rounds = Number(ruleValue(settings, 'tap', 'rounds'));
  const limitMs = Number(ruleValue(settings, 'tap', 'seconds')) * 1000;
  const generous = ruleValue(settings, 'tap', 'target') === 'generous';

  const seed = useRef(Date.now()).current;
  const rng = useMemo(() => createRng(seed), [seed]);
  const questions = useMemo(
    () => buildGameQuestions(content, entitledAreas, { ...settings.filters, areas }, 'locate', rounds, seed).filter((q) => q.type === 'locate' && content.imagesById.has(q.imageId)),
    [content, entitledAreas, settings.filters, areas, rounds, seed],
  );
  const bots = useMemo(() => makeBots(settings.bots, settings.botLevel, rng), [settings.bots, settings.botLevel, rng]);

  const [index, setIndex] = useState(0);
  const [scores, setScores] = useState<Record<string, number>>({});
  const [streaks, setStreaks] = useState<Record<string, number>>({});
  const [revealed, setRevealed] = useState(false);
  const [lastGain, setLastGain] = useState<number | null>(null);
  const [tally, setTally] = useState({ answered: 0, correct: 0 });
  const startedAt = useRef(Date.now());
  const after = useAfter();
  const left = useCountdown(limitMs, index, revealed);
  const question = questions[index];

  const settle = (you: { correct: boolean; ms: number }) => {
    if (revealed || !question) return;
    setRevealed(true);
    const nextScores = { ...scores };
    const nextStreaks = { ...streaks };
    const apply = (id: string, correct: boolean, ms: number) => {
      const streak = streaks[id] ?? 0;
      const gain = roundPoints(correct, ms, limitMs, streak);
      nextScores[id] = (nextScores[id] ?? 0) + gain;
      nextStreaks[id] = correct ? streak + 1 : 0;
      return gain;
    };
    setLastGain(apply('you', you.correct, you.ms));
    for (const b of bots) {
      const a = botAnswer(b.level, question.difficulty, limitMs, rng);
      apply(b.id, a.correct, a.ms);
    }
    setScores(nextScores);
    setStreaks(nextStreaks);
    const t = { answered: tally.answered + 1, correct: tally.correct + (you.correct ? 1 : 0) };
    setTally(t);
    after(REVEAL_MS, () => {
      if (index + 1 >= questions.length) return finish(nextScores, t);
      setIndex(index + 1);
      setRevealed(false);
      setLastGain(null);
      startedAt.current = Date.now();
    });
  };

  useEffect(() => {
    if (left === 0 && !revealed) settle({ correct: false, ms: limitMs });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left]);

  const finish = (s: Record<string, number>, t: { answered: number; correct: number }) => {
    const standings: Standing[] = [
      { id: 'you', name: 'You', isYou: true, score: s.you ?? 0 },
      ...bots.map((b) => ({ id: b.id, name: b.name, isYou: false, score: s[b.id] ?? 0 })),
    ];
    onFinish({
      headline: bots.length ? placeLine(rankOf(standings), standings.length) : `${s.you ?? 0} points`,
      line: `${t.correct} of ${t.answered} tapped right.`,
      standings,
      ...t,
    });
  };

  if (questions.length < 3) return <NotEnough onBack={onQuit} />;
  if (!question || question.type !== 'locate') return null;
  const image = content.imagesById.get(question.imageId)!;
  const frames = (question.frameImageIds ?? []).map((id) => content.imagesById.get(id)).filter((f): f is AnatomyImageAsset => !!f);
  const name = content.structuresById.get(question.targetStructureId)?.name ?? content.indexById.get(question.targetStructureId)?.name ?? '';
  const streak = streaks.you ?? 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <span style={eyebrow}>
          Round {index + 1} of {questions.length} · {scores.you ?? 0} pts
          {streak > 1 ? ` · streak ×${multiplier(streak).toFixed(2).replace(/\.?0+$/, '')}` : ''}
        </span>
        <button type="button" onClick={onQuit} className="border-0 bg-transparent p-0 underline" style={{ ...mono(12.5), color: 'var(--ink3)' }}>
          Leave game
        </button>
      </div>
      <p className="m-0" style={{ ...display(24), color: 'var(--ink)' }}>
        Tap the {name.toLowerCase().startsWith('the ') ? name.slice(4) : name}
        {revealed && lastGain !== null && (
          <span className="ml-3" style={{ ...mono(14, 600), color: lastGain ? 'var(--accd)' : 'var(--acc2d)' }}>
            {lastGain ? `+${lastGain}` : left === 0 ? 'Time up' : 'Missed'}
          </span>
        )}
      </p>
      <TimerBar leftMs={revealed ? 0 : left} totalMs={limitMs} />
      <div className="mx-auto w-full max-w-[560px]" style={{ pointerEvents: revealed ? 'none' : undefined }}>
        <HotspotImage
          key={question.id}
          image={image}
          frames={frames.length > 1 ? frames : undefined}
          targetStructureId={question.targetStructureId}
          toleranceMultiplier={(question.toleranceMultiplier ?? 1) * (generous ? 1.5 : 1)}
          onAnswer={(r) => {
            const ms = Date.now() - startedAt.current;
            onAnswer({ question, correct: r.correct, durationMs: ms }, true);
            settle({ correct: r.correct, ms });
          }}
        />
      </div>
      {bots.length > 0 && (
        <div className="flex flex-wrap gap-x-4 gap-y-1" style={{ ...mono(12), color: 'var(--ink3)' }}>
          {bots.map((b) => (
            <span key={b.id}>
              {b.name.split(' · ')[0]}: {scores[b.id] ?? 0}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
