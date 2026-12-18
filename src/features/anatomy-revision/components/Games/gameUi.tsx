import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { RevisionQuestion } from '../../types/question';
import type { AnatomyImageAsset } from '../../types/image';
import { AnatomyImageFigure } from '../shared/AnatomyImageFigure';
import { rotationFramesFor } from '../../lib/rotationFrames';
import { correctChoiceIndexes } from '../../lib/games/questions';

/** Shared pieces of the game screens: timer, scoreboard, the choice answers. */

export const mono = (size: number, weight = 500) => ({ font: `${weight} ${size}px/1.2 var(--font-mono)` });
export const display = (size: number, weight = 500) => ({ fontFamily: 'var(--font-display)', fontWeight: weight, fontSize: size, lineHeight: 1.1 });
export const eyebrow = { font: '500 10.5px/1 var(--font-mono)', letterSpacing: '.14em', textTransform: 'uppercase' as const, color: 'var(--ink3)' };

/** Milliseconds left of `totalMs`, restarting whenever `key` changes; stops at 0 or while paused. */
export function useCountdown(totalMs: number, key: unknown, paused = false): number {
  const [left, setLeft] = useState(totalMs);
  const endsAt = useRef(Date.now() + totalMs);
  useEffect(() => {
    endsAt.current = Date.now() + totalMs;
    setLeft(totalMs);
  }, [key, totalMs]);
  useEffect(() => {
    if (paused) return;
    const t = window.setInterval(() => setLeft(Math.max(0, endsAt.current - Date.now())), 100);
    return () => window.clearInterval(t);
  }, [paused, key]);
  return left;
}

export function TimerBar({ leftMs, totalMs }: { leftMs: number; totalMs: number }) {
  const pct = Math.max(0, Math.min(100, (leftMs / totalMs) * 100));
  const low = leftMs < totalMs * 0.25;
  return (
    <div className="flex items-center gap-3" aria-label={`${Math.ceil(leftMs / 1000)} seconds left`}>
      <div className="h-1.5 flex-1 overflow-hidden rounded-full" style={{ background: 'var(--line)' }}>
        <div className="h-full rounded-full transition-[width] duration-100 ease-linear" style={{ width: `${pct}%`, background: low ? 'var(--acc2)' : 'var(--acc)' }} />
      </div>
      <span className="tabular-nums" style={{ ...mono(13), color: low ? 'var(--acc2d)' : 'var(--ink2)', minWidth: 28, textAlign: 'right' }}>
        {Math.ceil(leftMs / 1000)}s
      </span>
    </div>
  );
}

export interface Standing {
  id: string;
  name: string;
  isYou: boolean;
  score: number;
  /** Shown after the score, e.g. "out in round 7". */
  detail?: string;
}

export function Scoreboard({ rows, unit = 'pts', keepOrder = false }: { rows: Standing[]; unit?: string; keepOrder?: boolean }) {
  const sorted = keepOrder ? rows : [...rows].sort((a, b) => b.score - a.score);
  return (
    <ol className="m-0 flex list-none flex-col gap-1.5 p-0">
      {sorted.map((r, i) => (
        <li
          key={r.id}
          className="flex items-center gap-3 rounded-[10px] px-3 py-2"
          style={{ background: r.isYou ? 'var(--accs)' : 'transparent', border: `1px solid ${r.isYou ? 'var(--acc)' : 'var(--line)'}` }}
        >
          <span className="tabular-nums" style={{ ...mono(12), color: 'var(--ink3)', width: 18 }}>
            {i + 1}
          </span>
          <span className="min-w-0 flex-1 truncate" style={{ font: `${r.isYou ? 600 : 400} 14.5px/1.3 var(--font-ui)`, color: r.isYou ? 'var(--accd)' : 'var(--ink)' }}>
            {r.name}
            {r.detail && <span style={{ color: 'var(--ink3)', fontWeight: 400 }}> · {r.detail}</span>}
          </span>
          <span className="tabular-nums" style={{ ...mono(13.5, 600), color: 'var(--ink)' }}>
            {r.score} {unit}
          </span>
        </li>
      ))}
    </ol>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-[14px] p-4 ${className}`} style={{ background: 'var(--sf)', border: '1px solid var(--line)' }}>
      {children}
    </div>
  );
}

export function PillButton({ children, onClick, primary = false, disabled = false, className = '' }: { children: ReactNode; onClick: () => void; primary?: boolean; disabled?: boolean; className?: string }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`min-h-[48px] rounded-[12px] px-5 transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45 ${className}`}
      style={{
        font: `600 15.5px/1 var(--font-ui)`,
        background: primary ? 'var(--acc-fill)' : 'transparent',
        color: primary ? 'var(--onacc)' : 'var(--ink)',
        border: primary ? '1px solid transparent' : '1px solid var(--line)',
      }}
    >
      {children}
    </button>
  );
}

/**
 * A multiple choice or OINA select question, answered once. One right answer:
 * a tap answers. Several ("choose all"): tap to pick, then Check. After the
 * answer the right choices show green and a wrong pick red.
 */
export function ChoiceQuestion({
  question,
  imagesById,
  onAnswer,
  locked,
  revealed,
}: {
  question: RevisionQuestion;
  imagesById: Map<string, AnatomyImageAsset>;
  onAnswer: (correct: boolean, selected: string, correctText: string) => void;
  /** No more answers (time ran out or already answered). */
  locked: boolean;
  /** Show the right answer. */
  revealed: boolean;
}) {
  const [picked, setPicked] = useState<number[]>([]);
  useEffect(() => setPicked([]), [question.id]);
  if (question.type !== 'mcq' && !(question.type === 'oina' && question.format === 'select')) return null;
  const choices = question.choices;
  const right = correctChoiceIndexes(question);
  const multi = right.length > 1;
  const correctText = right.map((i) => choices[i]).join(', ');
  const promptImage = question.type === 'mcq' && question.promptImageId ? imagesById.get(question.promptImageId) : undefined;
  const lines = question.type === 'mcq' ? question.promptLines : undefined;

  const submit = (sel: number[]) => {
    const correct = sel.length === right.length && sel.every((i) => right.includes(i));
    onAnswer(correct, sel.map((i) => choices[i]).join(', '), correctText);
  };
  const tap = (i: number) => {
    if (locked) return;
    if (!multi) {
      setPicked([i]);
      submit([i]);
      return;
    }
    setPicked((p) => (p.includes(i) ? p.filter((x) => x !== i) : [...p, i]));
  };

  return (
    <div className="flex flex-col gap-4">
      {promptImage && (
        <div className="mx-auto w-full max-w-[420px]">
          <AnatomyImageFigure image={promptImage} alt="Question picture" frames={rotationFramesFor(promptImage, imagesById.values())} subjectId={question.structureId} conceal={revealed ? undefined : 'name'} />
        </div>
      )}
      <div>
        <p className="m-0" style={{ ...display(21), color: 'var(--ink)' }}>
          {question.prompt}
        </p>
        {lines?.map((l) => (
          <p key={l} className="m-0 mt-1 text-[14.5px]" style={{ color: 'var(--ink2)' }}>
            {l}
          </p>
        ))}
        {multi && (
          <p className="m-0 mt-1.5" style={{ ...mono(12), color: 'var(--ink3)' }}>
            Choose all that apply
          </p>
        )}
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2" role="group" aria-label="Answers">
        {choices.map((c, i) => {
          const isRight = right.includes(i);
          const isPicked = picked.includes(i);
          const tone = revealed && isRight ? 'right' : revealed && isPicked ? 'wrong' : isPicked ? 'picked' : 'plain';
          return (
            <button
              key={`${c}-${i}`}
              type="button"
              disabled={locked}
              onClick={() => tap(i)}
              aria-pressed={multi ? isPicked : undefined}
              className="min-h-[52px] rounded-[12px] px-4 py-3 text-left transition-colors disabled:cursor-default"
              style={{
                font: '500 15px/1.35 var(--font-ui)',
                color: tone === 'plain' ? 'var(--ink)' : tone === 'wrong' ? 'var(--acc2d)' : 'var(--accd)',
                background: tone === 'right' || tone === 'picked' ? 'var(--accs)' : tone === 'wrong' ? 'var(--acc2s)' : 'var(--sf)',
                border: `1.5px solid ${tone === 'right' || tone === 'picked' ? 'var(--acc)' : tone === 'wrong' ? 'var(--acc2)' : 'var(--line)'}`,
              }}
            >
              {c}
            </button>
          );
        })}
      </div>
      {multi && !locked && (
        <PillButton primary disabled={!picked.length} onClick={() => submit(picked)}>
          Check
        </PillButton>
      )}
    </div>
  );
}

/** A short pause, then `then`. Cleared if the screen goes away first. */
export function useAfter(): (ms: number, then: () => void) => void {
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);
  return (ms, then) => {
    timers.current.push(window.setTimeout(then, ms));
  };
}
