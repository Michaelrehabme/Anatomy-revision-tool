import type { AnatomyContent } from '../../hooks/useAnatomyContent';
import type { GameChoices } from '../../games/settings';
import type { GameInfo } from '../../games/catalog';
import type { Player } from '../../games/bots';
import type { RevisionQuestion } from '../../types/question';
import type { Area } from '../../types/region';

/** One line of the final standings. */
export interface Standing {
  player: Player;
  score: number;
  /** A short note beside the score, such as "out in round 7". */
  detail?: string;
}

export interface GameResult {
  /** Best first. */
  standings: Standing[];
  /** What the score means, e.g. "metres", "points". */
  unit: string;
  /** Your questions answered and right. */
  answered: number;
  correct: number;
  /** Structures you missed, named, to show as coming back in reviews. */
  missed: { structureId: string; name: string }[];
}

export interface AnswerExtra {
  selectedAnswer?: string;
  correctAnswer?: string;
  durationMs?: number;
}

/** What every game screen is given. */
export interface GamePlayProps {
  game: GameInfo;
  choices: GameChoices;
  content: AnatomyContent;
  entitledAreas: readonly Area[];
  /** Phone layout. */
  compact: boolean;
  /** Count one of your answers towards your reviews (if the setting allows). */
  credit: (question: RevisionQuestion, correct: boolean, extra?: AnswerExtra) => void;
  onFinish: (result: GameResult) => void;
  onQuit: () => void;
}
