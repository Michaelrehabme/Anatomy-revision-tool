import { describe, expect, it } from 'vitest';
import { ALL_STRUCTURES } from '../../data/seed';
import { createRng } from '../../lib/rng';
import {
  actionPhrase,
  buildPatellaPrompts,
  matchPatellaAnswer,
  minAnswersFor,
  nextAlive,
  patellaStandings,
  pickPrompt,
  popPatella,
  POP_MS,
  RARE_CUT_SECONDS,
  startPatella,
  submitPatella,
  withPrompt,
  type PatellaConfig,
  type PatellaPrompt,
} from '../patella';

const config: PatellaConfig = { lives: 2, cap: 3, fuse: [10, 30], minTime: 8, promptTime: 60 };

const prompt: PatellaPrompt = {
  id: 'action:knee-flexion',
  text: 'Name a muscle that flexes the knee',
  answers: [
    { structureId: 'biceps-femoris', name: 'Biceps femoris', accepted: ['Biceps femoris'], rare: false },
    { structureId: 'semitendinosus', name: 'Semitendinosus', accepted: ['Semitendinosus'], rare: false },
    { structureId: 'gracilis', name: 'Gracilis', accepted: ['Gracilis'], rare: true },
  ],
};

const start = (ids = ['you', 'bot-1', 'bot-2']) => startPatella(ids, prompt, config, 0, createRng(1));

describe('prompts from the muscle data', () => {
  it('words action tags', () => {
    expect(actionPhrase('knee-flexion')).toBe('flexes the knee');
    expect(actionPhrase('hip-external-rotation')).toBe('laterally rotates the hip');
    expect(actionPhrase('neck-lateral-flexion')).toBe('laterally flexes the neck');
    expect(actionPhrase('ankle-plantarflexion')).toBe('plantarflexes the ankle');
    expect(actionPhrase('hip-stabilisation')).toBeNull();
  });

  it('gives every prompt at least as many answers as players, and never fewer than two', () => {
    expect(minAnswersFor(1)).toBe(2);
    expect(minAnswersFor(2)).toBe(2);
    expect(minAnswersFor(6)).toBe(6);
    for (const players of [2, 4, 8]) {
      const prompts = buildPatellaPrompts(ALL_STRUCTURES, ['hip'], minAnswersFor(players));
      expect(prompts.length).toBeGreaterThan(0);
      for (const p of prompts) expect(p.answers.length).toBeGreaterThanOrEqual(minAnswersFor(players));
    }
  });

  it('builds nerve and action prompts for the hip', () => {
    const prompts = buildPatellaPrompts(ALL_STRUCTURES, ['hip']);
    const femoral = prompts.find((p) => p.text === 'Name a muscle supplied by the femoral nerve');
    expect(femoral?.answers.map((a) => a.name)).toEqual(expect.arrayContaining(['Rectus Femoris', 'Sartorius'].map((n) => expect.stringMatching(new RegExp(n, 'i')))));
    expect(prompts.some((p) => p.text === 'Name a muscle that flexes the knee')).toBe(true);
  });

  it('accepts TFL and spelling slips for tensor fasciae latae', () => {
    const abducts = buildPatellaPrompts(ALL_STRUCTURES, ['hip']).find((p) => p.answers.some((a) => /tensor fasciae latae/i.test(a.name)))!;
    expect(abducts).toBeDefined();
    expect(matchPatellaAnswer(abducts, 'TFL')?.name).toMatch(/tensor fasciae latae/i);
    expect(matchPatellaAnswer(abducts, 'tensor fascia latae')?.name).toMatch(/tensor fasciae latae/i);
    expect(matchPatellaAnswer(abducts, 'deltoid')).toBeNull();
  });

  it('marks an action listed after a muscle’s first as rare', () => {
    const flexKnee = buildPatellaPrompts(ALL_STRUCTURES, ['hip', 'knee']).find((p) => p.id === 'action:knee-flexion')!;
    const gracilis = flexKnee.answers.find((a) => a.structureId === 'gracilis');
    expect(gracilis?.rare).toBe(true);
    expect(flexKnee.answers.some((a) => !a.rare)).toBe(true);
  });
});

describe('turns', () => {
  it('lets only the holder answer', () => {
    const s = start();
    expect(submitPatella(s, 1, 'Gracilis', config, 1000).outcome.kind).toBe('not-turn');
  });

  it('costs nothing for a wrong or repeated answer, and keeps the patella', () => {
    const s = start();
    const wrong = submitPatella(s, 0, 'Deltoid', config, 1000);
    expect(wrong.outcome.kind).toBe('nope');
    expect(wrong.state).toBe(s);
    expect(wrong.state.seats[0].lives).toBe(2);

    const said = submitPatella(s, 0, 'Biceps femoris', config, 1000).state;
    const back = { ...said, turn: 0 };
    const again = submitPatella(back, 0, 'biceps femoris', config, 2000);
    expect(again.outcome).toEqual({ kind: 'used', name: 'Biceps femoris', by: 'you' });
    expect(again.state.seats[0].lives).toBe(2);
  });

  it('passes on a right answer, keeping the burning fuse but topping it up to the least time', () => {
    const s = { ...start(), deadline: 5000 };
    const { state, outcome } = submitPatella(s, 0, 'Biceps femoris', config, 4000);
    expect(outcome.kind).toBe('ok');
    expect(state.turn).toBe(1);
    expect(state.deadline).toBe(4000 + config.minTime * 1000);
    const long = submitPatella({ ...s, deadline: 30000 }, 0, 'Biceps femoris', config, 4000).state;
    expect(long.deadline).toBe(30000);
  });

  it('cuts the next player’s time after a rare answer and gives a star', () => {
    const s = { ...start(), deadline: 30000 };
    const { state, outcome } = submitPatella(s, 0, 'gracilis', config, 4000);
    expect(outcome.kind).toBe('rare');
    expect(state.deadline).toBe(30000 - RARE_CUT_SECONDS * 1000);
    expect(state.seats[0].stars).toBe(1);
  });

  it('turns three stars into a life, up to the cap', () => {
    const s = { ...start(), seats: start().seats.map((x, i) => (i === 0 ? { ...x, stars: 2 } : x)) };
    const r = submitPatella(s, 0, 'gracilis', config, 0);
    expect(r.outcome.kind === 'rare' && r.outcome.lifeEarned).toBe(true);
    expect(r.state.seats[0]).toMatchObject({ lives: 3, stars: 0 });
    const capped = { ...s, seats: s.seats.map((x, i) => (i === 0 ? { ...x, lives: 3 } : x)) };
    const r2 = submitPatella(capped, 0, 'gracilis', config, 0);
    expect(r2.state.seats[0]).toMatchObject({ lives: 3, stars: 0 });
  });

  it('says when every answer is said', () => {
    let s = start();
    s = submitPatella(s, 0, 'Biceps femoris', config, 0).state;
    s = submitPatella(s, 1, 'Semitendinosus', config, 0).state;
    const last = submitPatella(s, 2, 'Gracilis', config, 0);
    expect(last.outcome.kind === 'rare' && last.outcome.promptDone).toBe(true);
    expect(withPrompt(last.state, prompt, 5).used).toEqual([]);
  });

  it('costs exactly one life when the fuse runs out, then skips to the next player still in', () => {
    const s = { ...start(), seats: start().seats.map((x, i) => (i === 1 ? { ...x, lives: 0 } : x)) };
    const popped = popPatella(s, config, 10_000, createRng(2));
    expect(popped.seats[0].lives).toBe(1);
    expect(popped.seats[2].lives).toBe(2);
    expect(popped.turn).toBe(2);
    expect(popped.pausedUntil).toBe(10_000 + POP_MS);
    expect(popped.deadline).toBeGreaterThanOrEqual(popped.pausedUntil + config.fuse[0] * 1000);
    expect(popped.over).toBe(false);
    // Nobody can answer while the pop shows.
    expect(submitPatella({ ...popped }, 2, 'Gracilis', config, 10_500).outcome.kind).toBe('not-turn');
  });

  it('ends when you are out, or one player is left', () => {
    const youLast = { ...start(), seats: start().seats.map((x, i) => (i === 0 ? { ...x, lives: 1 } : x)) };
    const out = popPatella(youLast, config, 0, createRng(3));
    expect(out.over).toBe(true);
    expect(out.outOrder).toEqual(['you']);

    const two = startPatella(['you', 'bot-1'], prompt, { ...config, lives: 1 }, 0, createRng(4));
    const botOut = popPatella({ ...two, turn: 1 }, config, 0, createRng(5));
    expect(botOut.over).toBe(true);
    expect(patellaStandings(botOut).map((x) => x.id)).toEqual(['you', 'bot-1']);
  });

  it('ranks the last out above the first out', () => {
    const s = { ...start(), seats: start().seats.map((x) => ({ ...x, lives: 0 })), outOrder: ['bot-2', 'bot-1', 'you'] };
    expect(patellaStandings(s).map((x) => [x.id, x.outPlace])).toEqual([
      ['you', 3],
      ['bot-1', 2],
      ['bot-2', 1],
    ]);
  });

  it('finds the next seat still in, round the circle', () => {
    const seats = start(['a', 'b', 'c', 'd']).seats.map((x, i) => (i === 1 || i === 2 ? { ...x, lives: 0 } : x));
    expect(nextAlive(seats, 0)).toBe(3);
    expect(nextAlive(seats, 3)).toBe(0);
  });

  it('picks a different prompt that fits the players', () => {
    const small = { ...prompt, id: 'p2', answers: prompt.answers.slice(0, 2) };
    expect(pickPrompt([prompt, small], 3, null, createRng(1))?.id).toBe(prompt.id);
    expect(pickPrompt([prompt, small], 2, prompt, createRng(1))?.id).toBe('p2');
    expect(pickPrompt([small], 3, null, createRng(1))).toBeNull();
  });
});
