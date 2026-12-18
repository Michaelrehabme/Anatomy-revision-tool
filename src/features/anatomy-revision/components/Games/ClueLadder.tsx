import { useEffect, useMemo, useRef, useState } from 'react';
import { createRng, type Rng } from '../../lib/rng';
import { botAccuracy, levelIndex, makeBots, type Bot } from '../../lib/games/bots';
import { buildClueRounds, CLUE_POINTS, type ClueRound } from '../../lib/games/clues';
import { ruleValue } from '../../lib/games/rules';
import { isAnswerMatch } from '../../lib/answerMatching';
import { PillButton, TimerBar, eyebrow, display, mono, useAfter, useCountdown, type Standing } from './gameUi';
import { placeLine, rankOf, type PlayProps } from './types';
import { NotEnough } from './NotEnough';

/**
 * Clue Ladder: one muscle's facts, one at a time. Guess at any point; earlier
 * is worth more, and a wrong guess locks you out of that muscle.
 */
const REVEAL_MS = 2600;

/** When a bot guesses this round (clue index), and whether it is right; null if it never guesses. */
function botGuess(bot: Bot, round: ClueRound, rng: Rng): { at: number; correct: boolean } | null {
  const knows = rng() < botAccuracy(bot.level, round.difficulty);
  const i = levelIndex(bot.level);
  const earliest = i >= 4 ? 0 : i >= 2 ? 1 : 2;
  if (knows) return { at: Math.min(3, earliest + Math.floor(rng() * 2)), correct: true };
  return rng() < 0.5 ? { at: Math.floor(rng() * 4), correct: false } : null;
}

export function ClueLadder({ settings, content, areas, onFinish, onQuit }: PlayProps) {
  const count = Number(ruleValue(settings, 'clue', 'rounds'));
  const order = String(ruleValue(settings, 'clue', 'order'));
  const clueMs = Number(ruleValue(settings, 'clue', 'clueSeconds')) * 1000;

  const seed = useRef(Date.now()).current;
  const rng = useMemo(() => createRng(seed), [seed]);
  const rounds = useMemo(
    () => buildClueRounds(content.structures, areas, count, order, createRng(seed + 1), settings.filters.difficulty),
    [content.structures, areas, count, order, seed, settings.filters.difficulty],
  );
  const bots = useMemo(() => makeBots(settings.bots, settings.botLevel, rng), [settings.bots, settings.botLevel, rng]);

  const [index, setIndex] = useState(0);
  const [clue, setClue] = useState(0);
  const [guess, setGuess] = useState('');
  const [outcome, setOutcome] = useState<null | { correct: boolean; points: number }>(null);
  const [revealed, setRevealed] = useState(false);
  const [scores, setScores] = useState<Record<string, number>>({});
  const [tally, setTally] = useState({ answered: 0, correct: 0 });
  const after = useAfter();
  const left = useCountdown(clueMs, `${index}-${clue}`, revealed || outcome !== null);
  const round = rounds[index];
  const inputRef = useRef<HTMLInputElement>(null);

  const endRound = (you: { correct: boolean; points: number } | null) => {
    if (revealed || !round) return;
    setRevealed(true);
    setClue(3);
    const next: Record<string, number> = { ...scores, you: (scores.you ?? 0) + (you?.points ?? 0) };
    for (const b of bots) {
      const g = botGuess(b, round, rng);
      if (g?.correct) next[b.id] = (next[b.id] ?? 0) + CLUE_POINTS[g.at];
    }
    setScores(next);
    const t = { answered: tally.answered + 1, correct: tally.correct + (you?.correct ? 1 : 0) };
    setTally(t);
    after(REVEAL_MS, () => {
      if (index + 1 >= rounds.length) return finish(next, t);
      setIndex(index + 1);
      setClue(0);
      setGuess('');
      setOutcome(null);
      setRevealed(false);
      window.setTimeout(() => inputRef.current?.focus(), 0);
    });
  };

  useEffect(() => {
    if (left > 0 || revealed || outcome) return;
    if (clue < 3) setClue(clue + 1);
    else endRound(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left]);

  const submit = () => {
    if (!round || outcome || revealed || !guess.trim()) return;
    const correct = isAnswerMatch(guess, round.accepted);
    const result = { correct, points: correct ? CLUE_POINTS[clue] : 0 };
    setOutcome(result);
    after(900, () => endRound(result));
  };

  const finish = (s: Record<string, number>, t: { answered: number; correct: number }) => {
    const standings: Standing[] = [
      { id: 'you', name: 'You', isYou: true, score: s.you ?? 0 },
      ...bots.map((b) => ({ id: b.id, name: b.name, isYou: false, score: s[b.id] ?? 0 })),
    ];
    onFinish({
      headline: bots.length ? placeLine(rankOf(standings), standings.length) : `${s.you ?? 0} points`,
      line: `${t.correct} of ${t.answered} muscles named.`,
      standings,
      ...t,
    });
  };

  if (rounds.length < 3) return <NotEnough onBack={onQuit} />;
  if (!round) return null;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <span style={eyebrow}>
          Muscle {index + 1} of {rounds.length} · {scores.you ?? 0} pts
        </span>
        <button type="button" onClick={onQuit} className="border-0 bg-transparent p-0 underline" style={{ ...mono(12.5), color: 'var(--ink3)' }}>
          Leave game
        </button>
      </div>
      <TimerBar leftMs={revealed || outcome ? 0 : left} totalMs={clueMs} />
      <ol className="m-0 flex list-none flex-col gap-2 p-0">
        {round.clues.map((c, i) => {
          const shown = i <= clue;
          return (
            <li
              key={c.kind}
              className="rounded-[12px] px-4 py-3 transition-opacity duration-300"
              style={{ background: shown ? 'var(--sf)' : 'transparent', border: `1px ${shown ? 'solid' : 'dashed'} var(--line)`, opacity: shown ? 1 : 0.6 }}
            >
              <div className="flex items-baseline justify-between gap-3">
                <span style={eyebrow}>
                  Clue {i + 1} · {c.label}
                </span>
                <span style={{ ...mono(11.5), color: 'var(--ink3)' }}>{CLUE_POINTS[i]} pts</span>
              </div>
              <p className="m-0 mt-1.5 text-[15px] leading-snug" style={{ color: shown ? 'var(--ink)' : 'var(--ink3)' }}>
                {shown ? c.text : 'Hidden'}
              </p>
            </li>
          );
        })}
      </ol>
      {revealed ? (
        <p className="m-0" style={{ ...display(22), color: outcome?.correct ? 'var(--accd)' : 'var(--ink)' }}>
          {outcome?.correct ? `Right: ${round.name}, +${outcome.points}` : `It was ${round.name}`}
        </p>
      ) : outcome && !outcome.correct ? (
        <p className="m-0 text-[15px]" style={{ color: 'var(--acc2d)' }}>
          Not quite, so you're out of this one.
        </p>
      ) : (
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <input
            ref={inputRef}
            autoFocus
            value={guess}
            onChange={(e) => setGuess(e.target.value)}
            placeholder="Type the muscle"
            aria-label="Your guess"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            className="min-h-[48px] min-w-0 flex-1 rounded-[12px] px-4"
            style={{ font: '400 16px/1 var(--font-ui)', background: 'var(--pg)', color: 'var(--ink)', border: '1.5px solid var(--line)' }}
          />
          <PillButton primary onClick={submit} disabled={!guess.trim()}>
            Guess
          </PillButton>
        </form>
      )}
    </div>
  );
}
