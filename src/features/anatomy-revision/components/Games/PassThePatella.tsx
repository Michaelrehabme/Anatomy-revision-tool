import { useEffect, useMemo, useRef, useState } from 'react';
import { createRng } from '../../lib/rng';
import { botAccuracy, levelIndex, makeBots, type Bot } from '../../lib/games/bots';
import { buildPatellaPrompts, FUSE_RANGE, matchPatellaAnswer, type PatellaPrompt } from '../../lib/games/patella';
import { ruleValue } from '../../lib/games/rules';
import type { BotLevel } from '../../lib/games/rules';
import { PillButton, display, eyebrow, mono, type Standing } from './gameUi';
import { type PlayProps } from './types';
import { NotEnough } from './NotEnough';

/**
 * Pass the Patella, after the hot-potato party word games (owner's rules, 18 Dec 2026):
 * - the prompt stays until every answer is said or the prompt time runs out
 * - everyone can type ahead, but only whoever holds the patella can answer
 * - a wrong or repeated answer costs nothing; the hidden fuse keeps burning
 * - the fuse is shared, and is raised to the least time when it reaches you
 * - a pop costs one life and the patella moves on to the next player
 * - a rare answer gives the next player less time and earns a star; 3 stars, a life (to the cap)
 * - a prompt needs at least one answer per player, and two with two players
 */
interface Seat {
  id: string;
  name: string;
  you: boolean;
  bot?: Bot;
  lives: number;
  stars: number;
  outAt?: number;
}

/** Same level steps as the other games (lib/games/bots.ts): more often right, quicker, and keener on rare answers. */
const KNOWS = (level: BotLevel) => botAccuracy(level);
const RARE_PICK = (level: BotLevel) => 0.05 + 0.1 * levelIndex(level);
const THINK = (level: BotLevel): [number, number] => [2800 - 450 * levelIndex(level), 7000 - 1000 * levelIndex(level)];

export function PassThePatella({ settings, content, areas, onFinish, onQuit }: PlayProps) {
  const startLives = Number(ruleValue(settings, 'patella', 'lives'));
  const lifeCap = Math.max(startLives, Number(ruleValue(settings, 'patella', 'lifeCap')));
  const [fuseLo, fuseHi] = FUSE_RANGE[String(ruleValue(settings, 'patella', 'fuse'))] ?? FUSE_RANGE.normal;
  const minTime = Number(ruleValue(settings, 'patella', 'minTime'));
  const promptMs = Number(ruleValue(settings, 'patella', 'promptTime')) * 1000;

  const seed = useRef(Date.now()).current;
  const rng = useMemo(() => createRng(seed), [seed]);
  const players = settings.bots + 1;
  const prompts = useMemo(() => buildPatellaPrompts(content.structures, areas, players), [content.structures, areas, players]);

  const g = useRef<{
    seats: Seat[];
    holder: number;
    fuseEndsAt: number;
    prompt: PatellaPrompt | null;
    promptEndsAt: number;
    used: Map<string, string>;
    botTryAt: number;
    queued: string | null;
    log: string[];
    over: boolean;
    flash: number;
    outOrder: number;
  } | null>(null);
  if (!g.current) {
    const bots = makeBots(settings.bots, settings.botLevel, rng);
    g.current = {
      seats: [{ id: 'you', name: 'You', you: true, lives: startLives, stars: 0 }, ...bots.map((b) => ({ id: b.id, name: b.name.split(' · ')[0], you: false, bot: b, lives: startLives, stars: 0 }))],
      holder: Math.floor(rng() * players),
      fuseEndsAt: 0,
      prompt: null,
      promptEndsAt: 0,
      used: new Map(),
      botTryAt: 0,
      queued: null,
      log: [],
      over: false,
      flash: 0,
      outOrder: 0,
    };
  }
  const [, render] = useState(0);
  const [input, setInput] = useState('');
  const [message, setMessage] = useState<{ text: string; tone: 'ok' | 'warn' | 'bad' } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const alive = () => g.current!.seats.filter((s) => s.lives > 0);
  const nextAlive = (from: number) => {
    const seats = g.current!.seats;
    for (let k = 1; k <= seats.length; k++) {
      const i = (from + k) % seats.length;
      if (seats[i].lives > 0) return i;
    }
    return from;
  };
  const say = (text: string) => {
    const s = g.current!;
    s.log = [text, ...s.log].slice(0, 6);
  };
  const newPrompt = (now: number) => {
    const s = g.current!;
    const need = Math.max(2, alive().length);
    const fit = prompts.filter((p) => p.answers.length >= need && p.id !== s.prompt?.id);
    const pool = fit.length ? fit : prompts;
    s.prompt = pool[Math.floor(rng() * pool.length)] ?? null;
    s.used = new Map();
    s.promptEndsAt = now + promptMs;
    s.flash = now;
  };
  const scheduleBot = (now: number) => {
    const s = g.current!;
    const seat = s.seats[s.holder];
    if (!seat.bot) return;
    const [lo, hi] = THINK(seat.bot.level);
    s.botTryAt = now + lo + rng() * (hi - lo);
  };
  const passFrom = (i: number, rare: boolean, now: number) => {
    const s = g.current!;
    s.holder = nextAlive(i);
    let remaining = Math.max(s.fuseEndsAt - now, minTime * 1000);
    if (rare) remaining = Math.max(3000, remaining - 4000);
    s.fuseEndsAt = now + remaining;
    scheduleBot(now);
  };
  const accept = (i: number, typed: string, now: number): 'ok' | 'wrong' | 'repeat' => {
    const s = g.current!;
    if (!s.prompt) return 'wrong';
    const hit = matchPatellaAnswer(typed, s.prompt.answers);
    if (!hit) return 'wrong';
    if (s.used.has(hit.structureId)) return 'repeat';
    const seat = s.seats[i];
    s.used.set(hit.structureId, seat.name);
    say(`${seat.name}: ${hit.name}${hit.rare ? ' ★' : ''}`);
    if (hit.rare) {
      seat.stars += 1;
      if (seat.stars >= 3) {
        seat.stars = 0;
        if (seat.lives < lifeCap) {
          seat.lives += 1;
          say(`${seat.name} earned a life`);
        }
      }
    }
    if (s.used.size >= s.prompt.answers.length) newPrompt(now);
    passFrom(i, hit.rare, now);
    return 'ok';
  };

  const finish = () => {
    const s = g.current!;
    if (s.over) return;
    s.over = true;
    const order = [...s.seats].sort((a, b) => (b.lives > 0 ? 1e9 : b.outAt ?? 0) - (a.lives > 0 ? 1e9 : a.outAt ?? 0));
    const standings: Standing[] = order.map((p) => ({ id: p.id, name: p.you ? 'You' : `${p.name} bot`, isYou: p.you, score: p.lives, detail: p.lives > 0 ? undefined : 'out' }));
    const rank = order.findIndex((p) => p.you) + 1;
    const said = [...s.log].length;
    onFinish({
      headline: rank === 1 ? 'You were the last one holding on' : `${rank}${rank === 2 ? 'nd' : rank === 3 ? 'rd' : 'th'} of ${order.length}`,
      line: 'Every muscle you named is checked against the nerve and action facts in the app.',
      standings,
      unit: 'lives',
      keepOrder: true,
      answered: said,
      correct: said,
    });
  };

  // The game clock.
  useEffect(() => {
    if (prompts.length === 0) return;
    const s = g.current!;
    const now = Date.now();
    newPrompt(now);
    s.fuseEndsAt = now + (fuseLo + rng() * (fuseHi - fuseLo)) * 1000;
    scheduleBot(now);
    const timer = window.setInterval(() => {
      const st = g.current!;
      if (st.over) return;
      const t = Date.now();
      if (t >= st.promptEndsAt) newPrompt(t);
      const seat = st.seats[st.holder];
      if (t >= st.fuseEndsAt) {
        seat.lives -= 1;
        say(`Pop! ${seat.you ? 'You lose' : `${seat.name} loses`} a life`);
        if (seat.lives <= 0) seat.outAt = ++st.outOrder;
        if (seat.you && seat.lives <= 0) return finish();
        if (alive().length <= 1) return finish();
        st.holder = nextAlive(st.holder);
        st.fuseEndsAt = t + (fuseLo + rng() * (fuseHi - fuseLo)) * 1000;
        st.fuseEndsAt = Math.max(st.fuseEndsAt, t + minTime * 1000);
        scheduleBot(t);
      } else if (seat.bot && t >= st.botTryAt && st.prompt) {
        const free = st.prompt.answers.filter((a) => !st.used.has(a.structureId));
        if (free.length && rng() < KNOWS(seat.bot.level)) {
          const rare = free.filter((a) => a.rare);
          const pickFrom = rare.length && rng() < RARE_PICK(seat.bot.level) ? rare : free;
          accept(st.holder, pickFrom[Math.floor(rng() * pickFrom.length)].name, t);
        } else {
          scheduleBot(t);
        }
      } else if (seat.you && st.queued) {
        const q = st.queued;
        st.queued = null;
        tryYours(q, t);
      }
      render((n) => n + 1);
    }, 100);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tryYours = (typed: string, now: number) => {
    const s = g.current!;
    const result = accept(0, typed, now);
    if (result === 'ok') {
      setInput('');
      setMessage({ text: 'Passed on', tone: 'ok' });
    } else if (result === 'repeat') {
      const hit = s.prompt ? matchPatellaAnswer(typed, s.prompt.answers) : null;
      setMessage({ text: `${hit?.name ?? 'That'} was already said by ${hit ? s.used.get(hit.structureId) : 'someone'}. No life lost, try another.`, tone: 'warn' });
    } else {
      setMessage({ text: `"${typed}" doesn't fit this prompt. No life lost, try another.`, tone: 'warn' });
    }
  };

  const submit = () => {
    const s = g.current!;
    const typed = input.trim();
    if (!typed || s.over || s.seats[0].lives <= 0) return;
    if (s.holder === 0) tryYours(typed, Date.now());
    else {
      s.queued = typed;
      setMessage({ text: 'Ready to go the moment the patella reaches you', tone: 'ok' });
    }
  };

  if (prompts.length === 0) return <NotEnough onBack={onQuit} />;
  const s = g.current;
  const you = s.seats[0];
  const yourTurn = s.holder === 0;
  const flashing = Date.now() - s.flash < 1200;
  const n = s.seats.length;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <span style={eyebrow}>
          {alive().length} of {n} still in
        </span>
        <button type="button" onClick={onQuit} className="border-0 bg-transparent p-0 underline" style={{ ...mono(12.5), color: 'var(--ink3)' }}>
          Leave game
        </button>
      </div>

      <div
        className="rounded-[14px] px-4 py-3 transition-colors duration-500"
        style={{ background: flashing ? 'var(--accs)' : 'var(--sf)', border: `1.5px solid ${flashing ? 'var(--acc)' : 'var(--line)'}` }}
        aria-live="polite"
      >
        <div style={eyebrow}>Name a muscle</div>
        <p className="m-0 mt-1.5" style={{ ...display(22), color: 'var(--ink)' }}>
          {s.prompt?.text}
        </p>
        <p className="m-0 mt-1" style={{ ...mono(12), color: 'var(--ink3)' }}>
          {s.used.size} of {s.prompt?.answers.length ?? 0} said
        </p>
      </div>

      <div className="relative mx-auto aspect-[1.6] w-full max-w-[520px]" aria-label="Players">
        {s.seats.map((p, i) => {
          const angle = (i / n) * Math.PI * 2 - Math.PI / 2;
          const x = 50 + Math.cos(angle) * 40;
          const y = 50 + Math.sin(angle) * 38;
          const holding = s.holder === i;
          return (
            <div key={p.id} className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1" style={{ left: `${x}%`, top: `${y}%`, opacity: p.lives > 0 ? 1 : 0.4 }}>
              <div
                className="grid h-11 w-11 place-items-center rounded-full transition-transform duration-300"
                style={{
                  background: p.you ? 'var(--acc)' : 'var(--ink3)',
                  color: 'var(--onacc)',
                  outline: holding ? '3px solid var(--acc2)' : 'none',
                  outlineOffset: 3,
                  transform: holding ? 'scale(1.12)' : 'none',
                  ...mono(13, 600),
                }}
              >
                {p.you ? 'You' : p.name.slice(0, 2)}
              </div>
              <span style={{ ...mono(11), color: 'var(--ink2)' }}>
                {p.lives > 0 ? '♥'.repeat(p.lives) : 'out'}
                {p.stars > 0 ? ` ${'★'.repeat(p.stars)}` : ''}
              </span>
            </div>
          );
        })}
        <div
          className="absolute h-8 w-8 -translate-x-1/2 -translate-y-1/2 transition-[left,top] duration-500 ease-out"
          style={{
            left: `${50 + Math.cos((s.holder / n) * Math.PI * 2 - Math.PI / 2) * 22}%`,
            top: `${50 + Math.sin((s.holder / n) * Math.PI * 2 - Math.PI / 2) * 20}%`,
          }}
          aria-label="The patella"
        >
          <svg viewBox="0 0 48 48" className="h-full w-full motion-safe:animate-pulse">
            <path d="M14 18c2.5-4.5 8-6.4 13-5.6 5.5.8 9.4 4.6 9.1 9-.4 5.5-3.9 12.6-8.4 17.9-1.7 2-4.9 2-6.6-.1C17.6 34.7 14.4 28.7 13.8 24c-.2-1.9.1-3.8.2-6z" fill="var(--pg)" stroke="var(--acc2)" strokeWidth="2.5" />
          </svg>
        </div>
      </div>

      {you.lives > 0 && (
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
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={yourTurn ? "It's yours! Type a muscle" : 'Type ahead while you wait'}
            aria-label="Your answer"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            className="min-h-[48px] min-w-0 flex-1 rounded-[12px] px-4"
            style={{ font: '400 16px/1 var(--font-ui)', background: 'var(--pg)', color: 'var(--ink)', border: `2px solid ${yourTurn ? 'var(--acc2)' : 'var(--line)'}` }}
          />
          <PillButton primary onClick={submit} disabled={!input.trim()}>
            {yourTurn ? 'Pass' : 'Ready'}
          </PillButton>
        </form>
      )}
      {message && (
        <p className="m-0 text-[14px]" style={{ color: message.tone === 'warn' ? 'var(--acc2d)' : 'var(--accd)' }}>
          {message.text}
        </p>
      )}
      <ul className="m-0 flex list-none flex-col gap-1 p-0" aria-label="What's been said">
        {s.log.map((l, i) => (
          <li key={`${l}-${i}`} style={{ ...mono(12.5), color: i === 0 ? 'var(--ink2)' : 'var(--ink3)' }}>
            {l}
          </li>
        ))}
      </ul>
    </div>
  );
}
