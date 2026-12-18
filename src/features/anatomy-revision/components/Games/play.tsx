/**
 * The pieces every game screen shares: a countdown, the timer bar, multiple
 * choice and typed answers, the prompt picture, and the bar along the top.
 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { AnatomyContent } from '../../hooks/useAnatomyContent';
import { isAnswerMatch } from '../../lib/answerMatching';
import { promptHighlightFrames } from '../../lib/promptHighlight';
import { rotationFramesFor } from '../../lib/rotationFrames';
import { ImageViewer } from '../shared/ImageViewer';
import { PromptHighlightOverlay } from '../shared/PromptHighlightOverlay';
import type { TypedGameQuestion } from '../../games/pool';

/**
 * Seconds left of `seconds`, counted from when `key` last changed, ticking every
 * 100 ms. Calls `onExpire` once at zero. `paused` stops the clock where it is.
 */
export function useCountdown(seconds: number, key: string | number, onExpire: () => void, paused = false): number {
  const [left, setLeft] = useState(seconds);
  const expire = useRef(onExpire);
  expire.current = onExpire;
  const endAt = useRef(0);
  const fired = useRef(false);
  useEffect(() => {
    endAt.current = Date.now() + seconds * 1000;
    fired.current = false;
    setLeft(seconds);
  }, [key, seconds]);
  useEffect(() => {
    if (paused) return;
    // Resume from where the clock stopped.
    const remaining = endAt.current - Date.now();
    if (remaining <= 0 && fired.current) return;
    const id = window.setInterval(() => {
      const ms = endAt.current - Date.now();
      setLeft(Math.max(0, ms / 1000));
      if (ms <= 0 && !fired.current) {
        fired.current = true;
        window.clearInterval(id);
        expire.current();
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [key, paused]);
  return left;
}

/** Shrinking bar plus "12 s left", for screen readers too. */
export function TimerBar({ left, total, label = true }: { left: number; total: number; label?: boolean }) {
  const share = total > 0 ? Math.max(0, Math.min(1, left / total)) : 0;
  const low = left <= Math.min(3, total * 0.25);
  return (
    <div className="flex items-center gap-3">
      <div
        className="h-1.5 flex-1 overflow-hidden rounded-full"
        style={{ background: 'var(--line)' }}
        role="progressbar"
        aria-label="Time left"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={Math.ceil(left)}
      >
        <i className="block h-full" style={{ width: `${share * 100}%`, background: low ? 'var(--acc2)' : 'var(--acc)', transition: 'width 100ms linear' }} />
      </div>
      {label && (
        <span className="w-14 text-right tabular-nums" style={{ font: '500 12.5px/1 var(--font-mono)', color: low ? 'var(--acc2d)' : 'var(--ink3)' }}>
          {Math.ceil(left)} s
        </span>
      )}
    </div>
  );
}

/** A setup chip: on/off, accent when on. */
export function Chip({ on, onClick, children, disabled }: { on: boolean; onClick: () => void; children: ReactNode; disabled?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      disabled={disabled}
      onClick={onClick}
      className="min-h-[40px] rounded-full px-4 transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-45"
      style={{
        font: `${on ? 600 : 500} 14px/1 var(--font-ui)`,
        border: `1.2px solid ${on ? 'var(--acc)' : 'var(--line)'}`,
        background: on ? 'var(--accs)' : 'transparent',
        color: on ? 'var(--accd)' : 'var(--ink2)',
      }}
    >
      {children}
    </button>
  );
}

export const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

/**
 * Four (or so) answers as buttons. `picked` is the player's choice once made;
 * with `reveal` the right one shows green and a wrong pick red. Keys 1-4 and
 * A-D pick too.
 */
export function ChoiceAnswer({
  choices,
  correctIndex,
  picked,
  reveal,
  onPick,
  compact,
}: {
  choices: string[];
  correctIndex: number;
  picked: number | null;
  reveal: boolean;
  onPick: (index: number) => void;
  compact: boolean;
}) {
  const locked = picked !== null || reveal;
  useEffect(() => {
    if (locked) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const k = e.key.toLowerCase();
      const at = /^[1-6]$/.test(k) ? Number(k) - 1 : LETTERS.map((l) => l.toLowerCase()).indexOf(k);
      if (at >= 0 && at < choices.length) {
        e.preventDefault();
        onPick(at);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [locked, choices.length, onPick]);
  return (
    <div className={compact ? 'flex flex-col gap-2' : 'grid grid-cols-2 gap-3'}>
      {choices.map((choice, i) => {
        const right = reveal && i === correctIndex;
        const wrong = reveal && picked === i && i !== correctIndex;
        const style: CSSProperties = {
          border: `1.5px solid ${right ? 'var(--acc)' : wrong ? 'var(--acc2)' : picked === i ? 'var(--ink3)' : 'var(--line)'}`,
          background: right ? 'var(--accs)' : wrong ? 'var(--acc2s)' : 'var(--sf)',
          color: 'var(--ink)',
        };
        return (
          <button
            key={i}
            type="button"
            disabled={locked}
            onClick={() => onPick(i)}
            className="flex min-h-[52px] items-center gap-3 rounded-[12px] px-4 py-3 text-left transition-colors duration-150 disabled:cursor-default"
            style={style}
          >
            <span style={{ font: '600 12px/1 var(--font-mono)', color: 'var(--ink3)' }}>{LETTERS[i]}</span>
            <span className={compact ? 'text-[15px] leading-snug' : 'text-[16.5px] leading-snug'}>{choice}</span>
            {right && <span className="sr-only">(right answer)</span>}
            {wrong && <span className="sr-only">(your answer, wrong)</span>}
          </button>
        );
      })}
    </div>
  );
}

/** Whether a typed answer is right, with the app's spelling grace (lib/answerMatching.ts). */
export function typedIsRight(question: Pick<TypedGameQuestion, 'accepted'>, text: string): boolean {
  return text.trim().length > 0 && isAnswerMatch(text, question.accepted);
}

/**
 * A text box and a button. Enter submits. `disabled` keeps what is typed:
 * games where you can type ahead of your turn pass `canSubmit={false}` and
 * the box stays live.
 */
export function TypedAnswer({
  onSubmit,
  disabled,
  canSubmit = true,
  placeholder = 'Type your answer',
  button = 'Check',
  resetKey,
  autoFocus = true,
  inputRef,
}: {
  onSubmit: (text: string) => void;
  disabled?: boolean;
  canSubmit?: boolean;
  placeholder?: string;
  button?: string;
  resetKey?: string | number;
  autoFocus?: boolean;
  inputRef?: React.RefObject<HTMLInputElement | null>;
}) {
  const [text, setText] = useState('');
  const own = useRef<HTMLInputElement | null>(null);
  const ref = inputRef ?? own;
  useEffect(() => {
    setText('');
    if (autoFocus) ref.current?.focus();
  }, [resetKey, autoFocus, ref]);
  return (
    <form
      className="flex gap-2"
      autoComplete="off"
      onSubmit={(e) => {
        e.preventDefault();
        if (disabled || !text.trim()) return;
        onSubmit(text);
      }}
    >
      <input
        ref={ref}
        value={text}
        onChange={(e) => setText(e.target.value)}
        disabled={disabled}
        aria-label="Your answer"
        placeholder={placeholder}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        className="min-h-[48px] min-w-0 flex-1 rounded-[12px] px-4 text-base"
        style={{ background: 'var(--sf)', border: '1.2px solid var(--line)', color: 'var(--ink)' }}
      />
      <button
        type="submit"
        disabled={disabled || !canSubmit || !text.trim()}
        className="min-h-[48px] rounded-[12px] px-5 font-semibold disabled:opacity-45"
        style={{ background: 'var(--acc-fill, var(--acc))', color: 'var(--onacc)', font: '600 15px/1 var(--font-ui)' }}
      >
        {button}
      </button>
    </form>
  );
}

/** The picture a choice or typed question asks about, with the structure picked out as in a session. */
export function QuestionPicture({
  content,
  imageId,
  structureId,
  questionId,
  revealName,
  maxHeight,
}: {
  content: Pick<AnatomyContent, 'imagesById'>;
  imageId: string;
  structureId: string;
  questionId: string;
  revealName: boolean;
  maxHeight?: number;
}) {
  const image = content.imagesById.get(imageId);
  if (!image) return null;
  const frames = rotationFramesFor(image, content.imagesById.values());
  return (
    <div className="mx-auto w-full" style={{ maxWidth: maxHeight ? maxHeight * 1.1 : undefined }}>
      <ImageViewer
        className="w-full"
        image={image}
        frames={promptHighlightFrames(frames, structureId)}
        resetKey={questionId}
        overlay={(current) => <PromptHighlightOverlay image={current} structureId={structureId} />}
        subjectId={structureId}
        conceal={revealName ? undefined : 'name'}
      />
    </div>
  );
}

/** The bar along the top of a game: name, where you are, and a way out. */
export function GameTopBar({ title, status, onQuit }: { title: string; status?: ReactNode; onQuit: () => void }) {
  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={onQuit}
        className="min-h-[40px] rounded-full px-3"
        style={{ border: '1px solid var(--line)', color: 'var(--ink2)', font: '500 13.5px/1 var(--font-ui)' }}
      >
        Leave
      </button>
      <span className="min-w-0 flex-1 truncate" style={{ font: '500 18px/1.1 var(--font-display)' }}>
        {title}
      </span>
      {status && <span style={{ font: '500 12.5px/1 var(--font-mono)', color: 'var(--ink3)' }}>{status}</span>}
    </div>
  );
}

/** A line under an answer saying how it went; announced to screen readers. */
export function Verdict({ tone, children }: { tone: 'right' | 'wrong' | 'plain'; children: ReactNode }) {
  return (
    <p
      role="status"
      aria-live="polite"
      className="m-0 min-h-[24px] text-[15px] leading-snug"
      style={{ color: tone === 'right' ? 'var(--accd)' : tone === 'wrong' ? 'var(--acc2d)' : 'var(--ink2)' }}
    >
      {children}
    </p>
  );
}

/** "1st", "2nd"... */
export function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] ?? s[v] ?? s[0]);
}
