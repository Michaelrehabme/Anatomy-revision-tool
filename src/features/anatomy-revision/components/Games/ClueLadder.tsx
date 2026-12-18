import { useEffect, useMemo, useRef, useState } from 'react';
import { makePlayers } from '../../games/bots';
import { CLUES_PER_ROUND, CLUE_LABELS, botCluePlan, buildClueRounds, cluePoints, isClueGuessRight, type BotCluePlan } from '../../games/clues';
import { namingQuestionFor } from '../../games/reviewCredit';
import { gameAreas, ruleValue } from '../../games/settings';
import { createRng } from '../../lib/rng';
import { GameTopBar, TimerBar, TypedAnswer, Verdict, useCountdown } from './play';
import { PlayerPiece } from './pieces';
import type { GamePlayProps } from './types';

const REVEAL_MS = 2400;

type You = { state: 'open' } | { state: 'right'; points: number } | { state: 'locked'; guess: string };

/**
 * Clue Ladder (concepts doc, game 2): a muscle's facts appear one at a time.
 * Guess on the first clue for 4 points, down to 1 on the last; a wrong guess
 * locks you out of that muscle. Bots guess at a clue that fits their level,
 * and their guesses stay hidden until the round ends.
 */
export function ClueLadder({ game, choices, content, entitledAreas, compact, credit, onFinish, onQuit }: GamePlayProps) {
  const clueSeconds = ruleValue(game, choices, 'clueSeconds');
  const rng = useMemo(() => createRng(), []);
  const rounds = useMemo(
    () => buildClueRounds(content.structures, gameAreas(choices.areas, entitledAreas), ruleValue(game, choices, 'rounds'), ruleValue(game, choices, 'order'), rng),
    // Built once per game.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const players = useMemo(() => makePlayers(choices.bots, choices.botLevel), [choices.bots, choices.botLevel]);

  const [ri, setRi] = useState(0);
  const [shown, setShown] = useState(1);
  const [revealing, setRevealing] = useState(false);
  const [you, setYou] = useState<You>({ state: 'open' });
  const [scores, setScores] = useState<Record<string, number>>({});
  const scoresRef = useRef<Record<string, number>>({});
  const tally = useRef({ answered: 0, correct: 0, missed: new Map<string, string>() });
  const timer = useRef<number | null>(null);
  useEffect(() => () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
  }, []);

  const round = rounds[ri];
  const plans = useMemo<Record<string, BotCluePlan>>(
    () => Object.fromEntries(players.filter((p) => !p.you).map((p) => [p.id, botCluePlan(p.level!, rng)])),
    // A fresh plan per round.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ri],
  );

  const addScore = (id: string, points: number) => {
    scoresRef.current = { ...scoresRef.current, [id]: (scoresRef.current[id] ?? 0) + points };
    setScores(scoresRef.current);
  };

  const endRound = () => {
    if (revealing) return;
    setRevealing(true);
    // Bots that hadn't guessed yet guess as they would have, so the round can end early without robbing them.
    for (const [id, plan] of Object.entries(plans)) if (plan.correct) addScore(id, cluePoints(plan.clue));
    timer.current = window.setTimeout(() => {
      if (ri + 1 >= rounds.length) {
        const s = scoresRef.current;
        onFinish({
          standings: players.map((p) => ({ player: p, score: s[p.id] ?? 0 })).sort((a, b) => b.score - a.score || (a.player.you ? -1 : 1)),
          unit: 'pts',
          answered: tally.current.answered,
          correct: tally.current.correct,
          missed: [...tally.current.missed].map(([structureId, name]) => ({ structureId, name })),
        });
        return;
      }
      setRi((i) => i + 1);
      setShown(1);
      setYou({ state: 'open' });
      setRevealing(false);
    }, REVEAL_MS);
  };

  const left = useCountdown(
    clueSeconds,
    `${ri}-${shown}`,
    () => {
      if (shown < CLUES_PER_ROUND) setShown((n) => n + 1);
      else endRound();
    },
    revealing,
  );

  const guess = (text: string) => {
    if (!round || revealing || you.state !== 'open') return;
    const right = isClueGuessRight(round, text);
    tally.current.answered++;
    credit(namingQuestionFor(round.muscle, 'none', game.id), right, { selectedAnswer: text, correctAnswer: round.name });
    if (right) {
      const points = cluePoints(shown);
      tally.current.correct++;
      addScore('you', points);
      setYou({ state: 'right', points });
      endRound();
    } else {
      tally.current.missed.set(round.structureId, round.name);
      setYou({ state: 'locked', guess: text });
    }
  };

  if (!round) {
    return (
      <div className="flex flex-col gap-4">
        <GameTopBar title={game.name} onQuit={onQuit} />
        <p style={{ color: 'var(--ink2)' }}>No muscles match these choices. Change the settings and try again.</p>
      </div>
    );
  }

  const botStatus = (id: string) => {
    const plan = plans[id];
    if (revealing) return plan.correct ? `right, +${cluePoints(plan.clue)}` : 'wrong';
    return plan.clue <= shown ? 'guessed' : '';
  };

  return (
    <div className={`flex flex-col ${compact ? 'gap-4' : 'mx-auto max-w-[880px] gap-5'}`}>
      <GameTopBar title={game.name} status={`Muscle ${ri + 1} of ${rounds.length}`} onQuit={onQuit} />

      <div className={compact ? 'flex flex-col gap-4' : 'grid gap-6'} style={compact ? undefined : { gridTemplateColumns: '1fr 240px' }}>
        <div className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="m-0" style={{ font: `500 ${compact ? 20 : 24}px/1.2 var(--font-display)` }}>
              {revealing ? round.name : 'Which muscle is this?'}
            </h2>
            {!revealing && <span style={{ font: '500 12.5px/1 var(--font-mono)', color: 'var(--ink3)' }}>Worth {cluePoints(shown)}</span>}
          </div>
          {!revealing && <TimerBar left={left} total={clueSeconds} />}
          <ol className="m-0 flex list-none flex-col gap-2 p-0" aria-label="Clues">
            {round.clues.map((c, i) => {
              const visible = revealing || i < shown;
              return (
                <li
                  key={c.kind}
                  className="flex flex-col gap-1 rounded-[12px] px-4 py-3"
                  style={{ background: visible ? 'var(--sf)' : 'transparent', border: `1px ${visible ? 'solid' : 'dashed'} var(--line)` }}
                >
                  <span style={{ font: '600 11.5px/1 var(--font-mono)', letterSpacing: '.08em', textTransform: 'uppercase', color: 'var(--ink3)' }}>
                    {i + 1}. {CLUE_LABELS[c.kind]}
                  </span>
                  <span className="text-[15.5px] leading-snug" style={{ color: visible ? 'var(--ink)' : 'var(--ink3)' }}>
                    {visible ? c.text : 'Coming up'}
                  </span>
                </li>
              );
            })}
          </ol>

          {you.state === 'open' && !revealing && <TypedAnswer resetKey={ri} onSubmit={guess} placeholder="Name the muscle" button="Guess" />}
          {you.state === 'locked' && !revealing && (
            <button
              type="button"
              onClick={endRound}
              className="min-h-[44px] self-start rounded-[12px] px-5"
              style={{ border: '1.2px solid var(--line)', color: 'var(--ink2)', font: '500 14.5px/1 var(--font-ui)' }}
            >
              Show the answer
            </button>
          )}
          <Verdict tone={you.state === 'right' ? 'right' : you.state === 'locked' ? 'wrong' : 'plain'}>
            {you.state === 'right'
              ? `Right: ${round.name}. +${you.points}.`
              : you.state === 'locked'
                ? revealing
                  ? `It was ${round.name}. You guessed “${you.guess}”.`
                  : `Not “${you.guess}”. Locked out of this muscle.`
                : revealing
                  ? `It was ${round.name}.`
                  : ''}
          </Verdict>
        </div>

        <ol className="m-0 flex list-none flex-col gap-2 self-start p-0" aria-label="Scores">
          {[...players]
            .sort((a, b) => (scores[b.id] ?? 0) - (scores[a.id] ?? 0))
            .map((p) => (
              <li key={p.id} className="flex items-center gap-2 rounded-[12px] px-3 py-2" style={{ background: p.you ? 'var(--accs)' : 'var(--sf)', border: '1px solid var(--line)' }}>
                <PlayerPiece piece={p.piece} you={p.you} size={28} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13.5px]">{p.name}</span>
                  {!p.you && (
                    <span className="block text-[12px]" style={{ color: 'var(--ink3)', minHeight: 14 }}>
                      {botStatus(p.id)}
                    </span>
                  )}
                </span>
                <span className="tabular-nums" style={{ font: '600 14px/1 var(--font-ui)' }}>
                  {scores[p.id] ?? 0}
                </span>
              </li>
            ))}
        </ol>
      </div>
    </div>
  );
}
