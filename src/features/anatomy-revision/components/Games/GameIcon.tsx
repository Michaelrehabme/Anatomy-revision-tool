import type { ReactNode } from 'react';
import type { GameId } from '../../games/catalog';

/** Each game's icon: a small drawing of how it plays, on the accent wash. */
const DRAWINGS: Record<GameId, ReactNode> = {
  'sprint-lane': (
    <>
      <path d="M5 13h26M5 24h18M5 35h30" stroke="var(--ink3)" strokeWidth="3" strokeDasharray="1 6" />
      <circle cx="33" cy="13" r="5" fill="var(--acc)" />
      <circle cx="25" cy="24" r="5" fill="var(--ink3)" />
      <circle cx="37" cy="35" r="5" fill="var(--ink3)" />
      <path d="M43 6v36" stroke="var(--ink)" strokeWidth="3" />
    </>
  ),
  'pass-the-patella': (
    <>
      <circle cx="24" cy="24" r="16" stroke="var(--ink3)" strokeWidth="2.5" strokeDasharray="2 5" />
      <circle cx="24" cy="8" r="4" fill="var(--ink3)" />
      <circle cx="40" cy="24" r="4" fill="var(--ink3)" />
      <circle cx="8" cy="24" r="4" fill="var(--ink3)" />
      <circle cx="24" cy="40" r="4" fill="var(--ink3)" />
      <path d="M17 20c1.5-3.5 12.5-3.5 14 0 1.2 2.6-1.8 12-7 14-5.2-2-8.2-11.4-7-14z" fill="var(--acc)" />
    </>
  ),
  'clue-ladder': (
    <>
      <path d="M14 6v36M34 6v36" stroke="var(--ink3)" strokeWidth="3" />
      <path d="M14 14h20M14 24h20M14 34h20" stroke="var(--ink3)" strokeWidth="3" />
      <rect x="18" y="10" width="12" height="8" rx="2" fill="var(--acc)" />
      <rect x="18" y="20" width="12" height="8" rx="2" fill="var(--ink3)" />
    </>
  ),
  'tap-rush': (
    <>
      <circle cx="24" cy="24" r="15" stroke="var(--ink3)" strokeWidth="2.5" />
      <circle cx="24" cy="24" r="8" stroke="var(--ink3)" strokeWidth="2.5" />
      <circle cx="24" cy="24" r="3.5" fill="var(--acc)" />
      <path d="M36 8l-6 8M40 13l-7 5" stroke="var(--acc)" strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  'three-lives': (
    <>
      {[10, 24, 38].map((x, i) => (
        <path
          key={x}
          d={`M${x} 31c-6-4.5-9-8-9-11.5a4.5 4.5 0 0 1 9-1.5 4.5 4.5 0 0 1 9 1.5c0 3.5-3 7-9 11.5z`}
          transform={`translate(${x * -0.05} 0)`}
          fill={i < 2 ? 'var(--acc)' : 'none'}
          stroke={i < 2 ? 'none' : 'var(--ink3)'}
          strokeWidth="2.5"
        />
      ))}
    </>
  ),
};

export function GameIcon({ id, size }: { id: GameId; size: number }) {
  return (
    <div
      aria-hidden="true"
      className="grid flex-none place-items-center"
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.26), background: 'var(--accs)' }}
    >
      <svg viewBox="0 0 48 48" width={size * 0.68} height={size * 0.68} fill="none" strokeLinecap="round">
        {DRAWINGS[id]}
      </svg>
    </div>
  );
}
