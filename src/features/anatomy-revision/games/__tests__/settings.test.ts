import { beforeEach, describe, expect, it } from 'vitest';
import { GAMES_BY_ID, listedGames, isPlayable, gamesPreview, RELEASE_ORDER } from '../catalog';
import {
  defaultChoices,
  gameAreas,
  getGameChoices,
  getReviewCreditMode,
  parseGameChoices,
  ruleValue,
  saveGameChoices,
  setReviewCreditMode,
} from '../settings';

const sprint = GAMES_BY_ID.get('sprint-lane')!;

describe('game choices', () => {
  beforeEach(() => localStorage.clear());

  it('defaults to each rule’s default and the game’s default kinds', () => {
    const c = defaultChoices(sprint);
    expect(c.kinds).toEqual(['choice']);
    expect(ruleValue(sprint, c, 'questions')).toBe(12);
    expect(c.bots).toBe(3);
  });

  it('saves per game and per user, and reads them back', () => {
    const c = { ...defaultChoices(sprint), bots: 5, rules: { questions: 20, seconds: 10 } };
    saveGameChoices('sprint-lane', 'u1', c);
    expect(getGameChoices('sprint-lane', 'u1')).toEqual(c);
    expect(getGameChoices('sprint-lane', 'u2')).toEqual(defaultChoices(sprint));
  });

  it('cleans saved choices against what the game offers today', () => {
    const parsed = parseGameChoices(sprint, {
      areas: ['hip', 'nowhere'],
      categories: ['muscle', 'planet'],
      kinds: ['typed'],
      bots: 99,
      botLevel: 'grandmaster',
      rules: { questions: 7, seconds: 20 },
    })!;
    expect(parsed.areas).toEqual(['hip']);
    expect(parsed.categories).toEqual(['muscle']);
    // Sprint Lane asks no typed questions: back to its defaults.
    expect(parsed.kinds).toEqual(['choice']);
    expect(parsed.bots).toBe(sprint.bots.max);
    expect(parsed.botLevel).toBe('intermediate');
    expect(parsed.rules).toEqual({ questions: 12, seconds: 20 });
  });

  it('never draws on an area outside the entitlement', () => {
    expect(gameAreas([], ['shoulder'])).toEqual(['shoulder']);
    expect(gameAreas(['hip'], ['shoulder'])).toEqual(['shoulder']);
    expect(gameAreas(['hip', 'shoulder'], ['shoulder', 'hip', 'knee'])).toEqual(['hip', 'shoulder']);
  });
});

describe('review credit setting', () => {
  beforeEach(() => localStorage.clear());
  it('defaults to push back and bring forward, and remembers a change', () => {
    expect(getReviewCreditMode('u1')).toBe('both');
    setReviewCreditMode('u1', 'push-only');
    expect(getReviewCreditMode('u1')).toBe('push-only');
    expect(getReviewCreditMode('u2')).toBe('both');
  });
});

describe('releases', () => {
  it('lists only the next game, coming soon, before any release', () => {
    expect(listedGames([], false)).toEqual([{ game: GAMES_BY_ID.get('sprint-lane'), playable: false }]);
  });
  it('lists released games as playable and the next one as coming soon', () => {
    const listed = listedGames(['sprint-lane'], false);
    expect(listed.map((l) => [l.game.id, l.playable])).toEqual([
      ['sprint-lane', true],
      ['pass-the-patella', false],
    ]);
  });
  it('lists every game, playable, in a preview build', () => {
    expect(listedGames([], true).every((l) => l.playable)).toBe(true);
    expect(listedGames([], true)).toHaveLength(RELEASE_ORDER.length);
  });
  it('keeps an unreleased game closed outside preview', () => {
    expect(isPlayable('tap-rush', [], false)).toBe(false);
    expect(isPlayable('tap-rush', ['tap-rush'], false)).toBe(true);
  });
  it('turns preview on for local builds and VITE_GAMES_PREVIEW=all only', () => {
    expect(gamesPreview({ DEV: true })).toBe(true);
    expect(gamesPreview({ DEV: false, VITE_GAMES_PREVIEW: 'all' })).toBe(true);
    expect(gamesPreview({ DEV: false })).toBe(false);
  });
});

describe('single-answer wording', () => {
  it('asks a one-answer OINA select question as one', async () => {
    const { singleAnswerPrompt } = await import('../pool');
    expect(singleAnswerPrompt('Select every nerve supply of Latissimus Dorsi.')).toBe('What is the nerve supply of Latissimus Dorsi?');
    expect(singleAnswerPrompt('The primary blood supply of the femoral head is the medial circumflex femoral artery. Select every other artery that also supplies it.')).toBe(
      'The primary blood supply of the femoral head is the medial circumflex femoral artery. Which other artery also supplies it?',
    );
  });
});

describe('guest taster', () => {
  it('gives guests only the newest released game, or the first in preview', async () => {
    const { guestGame } = await import('../catalog');
    expect(guestGame([], false)).toBeNull();
    expect(guestGame([], true)).toBe('sprint-lane');
    expect(guestGame(['sprint-lane', 'pass-the-patella'], false)).toBe('pass-the-patella');
  });
});
