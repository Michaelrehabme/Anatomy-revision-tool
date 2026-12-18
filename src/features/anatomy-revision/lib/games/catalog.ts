/**
 * The games (owner, 18 Dec 2026). Concepts doc:
 * https://claude.ai/artifact/9vETfCex5fT9RwE3KHTG2K
 *
 * Every game is built and playable against bots. RELEASED is the release
 * switch: a game not in it shows "Soon" to students and can be played only by
 * an admin, so the owner can test it on the live site before it goes out.
 * Release one game by adding its id here (Sprint Lane first, then roughly one a
 * month: Pass the Patella, Clue Ladder, Tap Rush, Three Lives).
 */
import type { Area } from '../../types/region';

export type GameId = 'sprint' | 'patella' | 'clue' | 'tap' | 'lives';

export const GAME_ORDER: readonly GameId[] = ['sprint', 'patella', 'clue', 'tap', 'lives'];

export const RELEASED: ReadonlySet<GameId> = new Set<GameId>([]);

export interface GameInfo {
  id: GameId;
  title: string;
  /** One line under the title. */
  tagline: string;
  players: string;
  /** The one-screen how-to, shown before a player's first game and from "How to play". */
  howTo: string[];
}

export const GAMES: Record<GameId, GameInfo> = {
  sprint: {
    id: 'sprint',
    title: 'Sprint Lane',
    tagline: 'Race down your lane. Right and fast moves you further.',
    players: 'You against up to 5 bots',
    howTo: [
      'Everyone gets the same question at the same time.',
      'A right answer moves your piece forward. A quick right answer moves it further.',
      'A wrong answer or running out of time leaves you where you are.',
      'First to the finish line wins. If time runs out, the furthest along wins.',
    ],
  },
  patella: {
    id: 'patella',
    title: 'Pass the Patella',
    tagline: 'Name a muscle that fits before the patella pops. No repeats.',
    players: '2 to 10 players',
    howTo: [
      'A prompt appears, such as "supplied by the femoral nerve". Whoever holds the patella types a muscle that fits.',
      'A right answer that nobody has said yet passes the patella on. You can type ahead while you wait.',
      'Wrong or repeated answers cost nothing, but the hidden fuse keeps burning.',
      'If it pops while you hold it, you lose a life. Rarer answers give the next player less time and earn a star; three stars earn a life.',
      'The last player with lives left wins.',
    ],
  },
  clue: {
    id: 'clue',
    title: 'Clue Ladder',
    tagline: 'Name the muscle from as few clues as you can.',
    players: 'You against up to 5 bots',
    howTo: [
      'The facts about one muscle appear one at a time: origin, insertion, nerve supply and action.',
      'Type your guess at any point. The earlier you get it right, the more points you score.',
      'A wrong guess locks you out of that muscle, so be sure before you guess.',
      'Most points after the last muscle wins.',
    ],
  },
  tap: {
    id: 'tap',
    title: 'Tap Rush',
    tagline: 'Tap the structure on the picture before time runs out.',
    players: 'You against up to 5 bots',
    howTo: [
      'A structure is named. Tap it on the picture before the timer runs out.',
      'Each right tap in a row raises your streak bonus. A wrong tap resets it.',
      'You can turn the picture where it has other angles.',
      'Most points after the last round wins.',
    ],
  },
  lives: {
    id: 'lives',
    title: 'Three Lives',
    tagline: 'Keep answering until you lose your lives. It gets harder as you go.',
    players: 'You against up to 5 bots',
    howTo: [
      'Everyone answers the same question. A wrong answer, or running out of time, costs a life.',
      'Questions step up from easy to hard every few rounds.',
      'The last player standing wins. If everyone is out in the same round, the most right answers wins.',
    ],
  },
};

/** Whether this player may start the game: released, or an admin testing it. */
export function canPlay(id: GameId, isAdmin: boolean): boolean {
  return RELEASED.has(id) || isAdmin;
}

/**
 * A visitor without an account may try one game (owner, 18 Dec 2026): the
 * newest released one, on one area, saving nothing, with a sign-up prompt at
 * the end. No third-party ads. Every other game needs a free account.
 */
export const GUEST_AREA: Area = 'shoulder';

export function guestGame(): GameId | null {
  const out = GAME_ORDER.filter((id) => RELEASED.has(id));
  return out.length ? out[out.length - 1] : null;
}
