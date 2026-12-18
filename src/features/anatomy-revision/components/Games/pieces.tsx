import type { PieceId } from '../../games/bots';

/**
 * Player pieces are bones (concepts doc, "Player icons are bones"). These are
 * simple drawn silhouettes so every piece reads at 24 px; the cut-outs from
 * the app's own bone renders can replace them one for one.
 */
const PATHS: Record<PieceId, string> = {
  femur: 'M9 6.5a3 3 0 1 0-2.6 4.4L21.1 25.6a3 3 0 1 0 4.4 2.6 3 3 0 1 0 2.6-4.4L13.4 9.1A3 3 0 1 0 9 6.5z',
  patella: 'M8 9c2-4 14-4 16 0 1.5 3-2 15-8 18C10 24 6.5 12 8 9z',
  scapula: 'M5 7h22l-9 20zM8 11l17-1',
  humerus: 'M16 4a4 4 0 0 1 4 4c0 2-2 3-2.4 4.5L17.5 22c2 .5 4.5 2 4.5 4.5 0 1.5-1.5 2-3 1.5l-3-1-3 1c-1.5.5-3 0-3-1.5 0-2.5 2.5-4 4.5-4.5l-.1-9.5C13 11 12 10 12 8a4 4 0 0 1 4-4z',
  talus: 'M6 18c0-7 7-11 14-10 5 1 7 5 6 9-1 5-6 8-12 8-5 0-8-3-8-7z',
  calcaneus: 'M5 14c0-4 4-7 9-7h6c4 0 7 3 7 7v3c0 4-3 7-7 7H11c-3 0-6-2-6-5z',
  sacrum: 'M6 6h20l-3 11-7 10-7-10z',
  atlas: 'M10 5h12a3 3 0 0 1 3 3v3a3 3 0 0 1-3 3H10a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3zM16 14v13M6 20l10-2 10 2',
  vertebra: 'M11 6h10a3 3 0 0 1 3 3v5a3 3 0 0 1-3 3H11a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3zM16 17v9M8 23l8-3 8 3',
  tibia: 'M10 5h12c0 3-2 4-3.5 5l-1 12c2 1 3 2.5 3 4H11.5c0-1.5 1-3 3-4l-1-12C12 9 10 8 10 5z',
};

export const PIECE_NAMES: Record<PieceId, string> = {
  femur: 'Femur',
  patella: 'Patella',
  scapula: 'Scapula',
  humerus: 'Humerus',
  talus: 'Talus',
  calcaneus: 'Calcaneus',
  sacrum: 'Sacrum',
  atlas: 'Atlas',
  vertebra: 'Lumbar vertebra',
  tibia: 'Tibia',
};

/** A player's piece: the bone on a disc, accent for you and grey for bots. */
export function PlayerPiece({ piece, you, size = 40, title }: { piece: PieceId; you: boolean; size?: number; title?: string }) {
  return (
    <span
      className="grid flex-none place-items-center rounded-full"
      style={{ width: size, height: size, background: you ? 'var(--acc)' : 'var(--ink3)' }}
      title={title ?? PIECE_NAMES[piece]}
    >
      <svg viewBox="0 0 32 32" width={size * 0.64} height={size * 0.64} fill="none" stroke="var(--onacc)" strokeWidth="2.4" strokeLinejoin="round" aria-hidden="true">
        <path d={PATHS[piece]} />
      </svg>
    </span>
  );
}
