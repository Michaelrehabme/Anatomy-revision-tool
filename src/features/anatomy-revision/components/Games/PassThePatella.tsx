import { useEffect, useMemo, useReducer, useRef, useState, type FormEvent } from 'react';
import { botRecall, botThinkSeconds, makePlayers } from '../../games/bots';
import {
  FUSE_RANGES,
  RARE_CUT_SECONDS,
  buildPatellaPrompts,
  minAnswersFor,
  patellaStandings,
  pickPrompt,
  popPatella,
  startPatella,
  submitPatella,
  withPrompt,
  type PatellaConfig,
  type PatellaState,
} from '../../games/patella';
import { factQuestionFor } from '../../games/reviewCredit';
import { gameAreas, ruleValue } from '../../games/settings';
import { createRng } from '../../lib/rng';
import { GameTopBar, Verdict, ordinal } from './play';
import { PlayerPiece } from './pieces';
import type { GamePlayProps } from './types';

const TICK_MS = 100;

/** The patella itself, drawn. */
function PatellaShape() {
  return (
    <svg viewBox="0 0 32 32" width="100%" height="100%" aria-hidden="true">
      <path d="M8 9c2-4 14-4 16 0 1.5 3-2 15-8 18C10 24 6.5 12 8 9z" fill="var(--ink)" stroke="var(--pg)" strokeWidth="1.6" />
      <path d="M12 12q4-2 8 0" stroke="var(--ink3)" strokeWidth="1.4" fill="none" />
    </svg>
  );
}

/**
 * Pass the Patella (concepts doc, game 6): a hot-potato game. Whoever holds
 * the patella names a muscle that fits the prompt and hasn't been said, which
 * passes it on. The rules are the owner's (18 Dec 2026) and live as pure
 * steps in games/patella.ts; this screen runs the clock, the bots and the
 * drawing.
 */
export function PassThePatella({ game, choices, content, entitledAreas, compact, credit, onFinish, onQuit }: GamePlayProps) {
  const players = useMemo(() => makePlayers(choices.bots, choices.botLevel), [choices.bots, choices.botLevel]);
  const config = useMemo<PatellaConfig>(() => {
    const lives = ruleValue(game, choices, 'lives');
    return {
      lives,
      cap: Math.max(ruleValue(game, choices, 'cap'), lives),
      fuse: FUSE_RANGES[ruleValue(game, choices, 'fuse')] ?? FUSE_RANGES[1],
      minTime: ruleValue(game, choices, 'minTime'),
      promptTime: ruleValue(game, choices, 'promptTime'),
    };
  }, [game, choices]);
  const rng = useMemo(() => createRng(), []);
  const prompts = useMemo(
    () => buildPatellaPrompts(content.structures, gameAreas(choices.areas, entitledAreas), minAnswersFor(players.length)),
    // Built once per game.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const st = useRef<PatellaState | null>(null);
  if (st.current === null) {
    const first = pickPrompt(prompts, players.length, null, rng);
    if (first) st.current = startPatella(players.map((p) => p.id), first, config, Date.now(), rng);
  }
  const [, redraw] = useReducer((x: number) => x + 1, 0);
  /** Bumped whenever the patella changes hands or pops, so a bot's pending turn can tell it is stale. */
  const hand = useRef(0);
  const [text, setText] = useState('');
  const textRef = useRef('');
  const queued = useRef(false);
  const [message, setMessage] = useState<{ tone: 'right' | 'wrong' | 'plain'; text: string }>({ tone: 'plain', text: '' });
  const tally = useRef({ answered: 0, correct: 0 });
  const finished = useRef(false);
  const botTimer = useRef<number | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const nameOf = (id: string) => (id === 'you' ? 'You' : (players.find((p) => p.id === id)?.name ?? id));
  const youIndex = 0;

  const apply = (next: PatellaState) => {
    const cur = st.current!;
    if (next.turn !== cur.turn || next.popSeat !== cur.popSeat) hand.current++;
    st.current = next;
    redraw();
  };

  const newPrompt = (why: string) => {
    const cur = st.current!;
    const prompt = pickPrompt(prompts, cur.seats.filter((s) => s.lives > 0).length, cur.prompt, rng) ?? cur.prompt;
    st.current = withPrompt(cur, prompt, Date.now());
    setMessage({ tone: 'plain', text: why });
    redraw();
  };

  const submit = (seat: number, raw: string) => {
    const cur = st.current;
    if (!cur) return;
    const { state: next, outcome } = submitPatella(cur, seat, raw, config, Date.now());
    const who = nameOf(cur.seats[seat].id);
    if (seat === youIndex) {
      if (outcome.kind !== 'not-turn') tally.current.answered++;
      if (outcome.kind === 'nope') setMessage({ tone: 'wrong', text: 'Not one of these. Try another. No life lost.' });
      if (outcome.kind === 'used')
        setMessage({ tone: 'wrong', text: `${outcome.name} was already said by ${outcome.by === 'you' ? 'you' : nameOf(outcome.by)}. Try another. No life lost.` });
    }
    if (outcome.kind !== 'ok' && outcome.kind !== 'rare') return;
    apply(next);
    if (seat === youIndex) {
      tally.current.correct++;
      textRef.current = '';
      setText('');
      const structure = content.structuresById.get(outcome.answer.structureId);
      if (structure) {
        credit(factQuestionFor(structure, cur.prompt.id.startsWith('nerve:') ? 'nerve' : 'action', game.id), true, {
          selectedAnswer: raw,
          correctAnswer: outcome.answer.name,
        });
      }
    }
    const notes: string[] = [];
    if (outcome.kind === 'rare') notes.push(`Rare answer from ${seat === youIndex ? 'you' : who}: the next player gets ${RARE_CUT_SECONDS} s less.`);
    if (outcome.lifeEarned) notes.push(`${seat === youIndex ? 'You earn' : `${who} earns`} a life.`);
    if (notes.length) setMessage({ tone: seat === youIndex ? 'right' : 'plain', text: notes.join(' ') });
    else if (seat === youIndex) setMessage({ tone: 'right', text: `${outcome.answer.name}. Passed on.` });
    else setMessage({ tone: 'plain', text: `${who}: ${outcome.answer.name}.` });
    if (outcome.promptDone) newPrompt('Every answer was said. New prompt.');
  };

  function finish(state: PatellaState) {
    if (finished.current) return;
    finished.current = true;
    const order = patellaStandings(state);
    const left = state.seats.filter((s) => s.lives > 0).length;
    onFinish({
      standings: order.map((o) => ({
        player: players.find((p) => p.id === o.id)!,
        score: o.answers,
        detail: o.outPlace === null ? (left === 1 ? 'last one in' : 'still in') : o.outPlace === 1 ? 'first out' : `${ordinal(o.outPlace)} out`,
      })),
      unit: 'answers',
      answered: tally.current.answered,
      correct: tally.current.correct,
      missed: [],
    });
  }

  // The clock: the hidden fuse, the prompt's time, the pop, and a queued answer.
  useEffect(() => {
    const id = window.setInterval(() => {
      const cur = st.current;
      if (!cur || finished.current) return;
      const now = Date.now();
      if (cur.over) {
        if (now >= cur.pausedUntil) finish(cur);
        return;
      }
      if (cur.popSeat !== null && now >= cur.pausedUntil) {
        apply({ ...cur, popSeat: null });
      } else if (now >= cur.pausedUntil) {
        if (now >= cur.deadline) {
          const holder = cur.seats[cur.turn].id;
          const next = popPatella(cur, config, now, rng);
          apply(next);
          setMessage({
            tone: holder === 'you' ? 'wrong' : 'plain',
            text: `Pop! Time ran out. ${holder === 'you' ? 'You lose' : `${nameOf(holder)} loses`} a life${next.over ? '.' : ', and the patella moves on.'}`,
          });
        } else if ((now - cur.promptAt) / 1000 >= config.promptTime) {
          newPrompt('New prompt: time moved it on.');
        } else if (queued.current && cur.turn === youIndex && textRef.current.trim()) {
          queued.current = false;
          submit(youIndex, textRef.current);
        }
      }
      // The wobble and the prompt's bar move every tick.
      redraw();
    }, TICK_MS);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A bot holding the patella thinks, then answers (or thinks again).
  const cur = st.current;
  const handNow = hand.current;
  useEffect(() => {
    if (!cur || cur.over || players[cur.turn]?.you) return;
    const level = players[cur.turn].level!;
    const think = () => {
      const wait = Math.max(0, cur.pausedUntil - Date.now()) + botThinkSeconds(level, rng) * 1000;
      botTimer.current = window.setTimeout(() => {
        const now = st.current;
        if (!now || now.over || hand.current !== handNow) return;
        const { know, rare } = botRecall(level);
        const free = now.prompt.answers.filter((a) => !now.used.some((u) => u.structureId === a.structureId));
        if (free.length && rng() < know) {
          const rares = free.filter((a) => a.rare);
          const commons = free.filter((a) => !a.rare);
          const pool = rares.length && (rng() < rare || !commons.length) ? rares : commons.length ? commons : rares;
          submit(now.turn, pool[Math.floor(rng() * pool.length)].name);
        } else {
          think();
        }
      }, wait);
    };
    think();
    return () => {
      if (botTimer.current !== null) window.clearTimeout(botTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handNow]);

  if (!cur) {
    return (
      <div className="flex flex-col gap-4">
        <GameTopBar title={game.name} onQuit={onQuit} />
        <p style={{ color: 'var(--ink2)' }}>Not enough prompts for this many players in these areas. Change the settings and try again.</p>
      </div>
    );
  }

  const now = Date.now();
  const yourTurn = cur.turn === youIndex && now >= cur.pausedUntil && !cur.over;
  const youOut = cur.seats[youIndex].lives === 0;
  const fuseLeft = Math.max(0, (cur.deadline - now) / 1000);
  // Faster as the hidden fuse burns down: in steps, so the animation doesn't restart every tick.
  const wobble = Math.max(0.25, Math.min(1.1, Math.ceil(fuseLeft / 2) * 0.25));
  const promptShare = Math.max(0, 1 - (now - cur.promptAt) / 1000 / config.promptTime);
  const seatAt = (i: number) => {
    const a = Math.PI / 2 + (i * 2 * Math.PI) / cur.seats.length;
    return [50 + 39 * Math.cos(a), 50 + 38 * Math.sin(a)];
  };
  const holderSeat = cur.popSeat ?? cur.turn;
  const [hx, hy] = seatAt(holderSeat);
  const seatSize = compact ? (cur.seats.length > 6 ? 30 : 38) : 48;

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!textRef.current.trim() || youOut || cur.over) return;
    if (!yourTurn) {
      queued.current = true;
      setMessage({ tone: 'plain', text: 'Ready. It goes as soon as the patella reaches you.' });
      return;
    }
    submit(youIndex, textRef.current);
    input.current?.select();
  };

  const promptBlock = (
    <div className="flex w-full flex-col items-center gap-2 text-center">
      <div style={{ font: '500 12px/1 var(--font-mono)', letterSpacing: '.08em', textTransform: 'uppercase', color: 'var(--ink3)' }}>Prompt</div>
      <h2 className="m-0" style={{ font: `500 ${compact ? 19 : 22}px/1.2 var(--font-display)` }}>
        {cur.prompt.text}
      </h2>
      <div className="h-1 w-3/4 overflow-hidden rounded-full" style={{ background: 'var(--line)' }} aria-hidden="true">
        <i className="block h-full" style={{ width: `${promptShare * 100}%`, background: 'var(--ink3)', transition: 'width 100ms linear' }} />
      </div>
      <ul className="m-0 flex max-h-[84px] list-none flex-wrap justify-center gap-1 overflow-hidden p-0" aria-label="Already said">
        {cur.used.map((u) => (
          <li
            key={u.structureId}
            className="rounded-full px-2 py-0.5 text-[12.5px]"
            style={{ background: u.rare ? 'var(--accs)' : 'var(--sf)', color: u.rare ? 'var(--accd)' : 'var(--ink2)', border: '1px solid var(--line)' }}
          >
            {u.name}
            {u.rare && <span className="sr-only"> (rare)</span>}
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <div className={`flex flex-col ${compact ? 'gap-3' : 'mx-auto max-w-[760px] gap-4'}`}>
      <style>{`
        @keyframes patella-wob{0%,100%{transform:scale(1) rotate(-6deg)}50%{transform:scale(1.12) rotate(6deg)}}
        @keyframes patella-pop{0%{transform:scale(1)}40%{transform:scale(1.9);opacity:1}100%{transform:scale(2.4);opacity:0}}
        @media (prefers-reduced-motion: reduce){.patella-move,.patella-move *{animation:none!important;transition:none!important}}
      `}</style>
      <GameTopBar title={game.name} status={youOut ? 'You’re out' : `${cur.seats.filter((s) => s.lives > 0).length} left`} onQuit={onQuit} />
      {compact && promptBlock}

      <div className="relative mx-auto w-full" style={{ maxWidth: compact ? 360 : 600, aspectRatio: compact ? '1 / 0.82' : '1 / 0.9' }}>
        {!compact && (
          <div className="absolute flex items-center justify-center" style={{ left: '24%', right: '24%', top: '24%', bottom: '24%' }}>
            {promptBlock}
          </div>
        )}
        {cur.seats.map((s, i) => {
          const [x, y] = seatAt(i);
          const p = players[i];
          const holding = i === cur.turn && !cur.over && cur.popSeat === null;
          return (
            <div
              key={s.id}
              className="absolute flex flex-col items-center gap-0.5 text-center"
              style={{ left: `${x}%`, top: `${y}%`, transform: 'translate(-50%,-50%)', width: compact ? 74 : 112, opacity: s.lives > 0 ? 1 : 0.35 }}
            >
              <span className="rounded-full" style={{ padding: 2, border: `3px solid ${holding ? 'var(--accd)' : 'transparent'}` }}>
                <PlayerPiece piece={p.piece} you={p.you} size={seatSize} />
              </span>
              <span className="w-full truncate" style={{ font: `${p.you ? 600 : 400} ${compact ? 11 : 13}px/1.2 var(--font-ui)` }}>
                {p.you ? 'You' : compact ? p.name.replace('Bot · ', '') : p.name}
                {holding && <span className="sr-only"> (holding the patella)</span>}
              </span>
              <span style={{ font: `500 ${compact ? 11 : 12}px/1 var(--font-ui)`, color: s.lives > 0 ? 'var(--acc2d)' : 'var(--ink3)', letterSpacing: 2 }}>
                {s.lives > 0 ? (
                  <>
                    <span aria-hidden="true">{'♥'.repeat(s.lives)}</span>
                    <span className="sr-only">
                      {s.lives} {s.lives === 1 ? 'life' : 'lives'}
                    </span>
                    {s.stars > 0 && (
                      <span style={{ color: 'var(--accd)' }}>
                        {' '}
                        <span aria-hidden="true">{'★'.repeat(s.stars)}</span>
                        <span className="sr-only">
                          , {s.stars} {s.stars === 1 ? 'star' : 'stars'}
                        </span>
                      </span>
                    )}
                  </>
                ) : (
                  'out'
                )}
              </span>
              {!compact && (
                <span className="w-full truncate text-[12px]" style={{ color: 'var(--accd)', minHeight: 16 }}>
                  {s.said ?? ''}
                </span>
              )}
            </div>
          );
        })}
        <div
          className="patella-move pointer-events-none absolute"
          style={{
            left: `${50 + (hx - 50) * 0.66}%`,
            top: `${50 + (hy - 50) * 0.6}%`,
            width: compact ? 40 : 54,
            height: compact ? 40 : 54,
            transform: 'translate(-50%,-50%)',
            transition: 'left .5s cubic-bezier(.3,1.3,.5,1), top .5s cubic-bezier(.3,1.3,.5,1)',
          }}
          aria-hidden="true"
        >
          <div className="h-full w-full" style={{ animation: cur.popSeat !== null ? 'patella-pop .6s ease-out forwards' : `patella-wob ${wobble}s ease-in-out infinite` }}>
            <PatellaShape />
          </div>
        </div>
      </div>

      <form onSubmit={onSubmit} className="flex gap-2" autoComplete="off">
        <input
          ref={input}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            textRef.current = e.target.value;
          }}
          disabled={youOut || cur.over}
          aria-label="Your answer"
          placeholder={youOut ? 'You’re out.' : 'Type any time, press Enter on your turn'}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          autoFocus
          className="min-h-[48px] min-w-0 flex-1 rounded-[12px] px-4 text-base"
          style={{ background: 'var(--sf)', border: `1.2px solid ${yourTurn ? 'var(--acc)' : 'var(--line)'}`, color: 'var(--ink)' }}
        />
        <button
          type="submit"
          disabled={youOut || cur.over || !text.trim()}
          className="min-h-[48px] rounded-[12px] px-5 disabled:opacity-45"
          style={{ background: 'var(--acc-fill, var(--acc))', color: 'var(--onacc)', font: '600 15px/1 var(--font-ui)' }}
        >
          {yourTurn ? 'Pass' : 'Ready'}
        </button>
      </form>
      <p className="m-0 text-[13.5px]" style={{ color: yourTurn ? 'var(--accd)' : 'var(--ink3)' }}>
        {cur.over ? 'Game over. Results in a moment.' : yourTurn ? 'Your turn: name a muscle and pass it on.' : cur.popSeat !== null ? '' : `${nameOf(cur.seats[cur.turn].id)} ${cur.turn === youIndex ? 'have' : 'has'} the patella.`}
      </p>
      <Verdict tone={message.tone}>{message.text}</Verdict>
    </div>
  );
}
