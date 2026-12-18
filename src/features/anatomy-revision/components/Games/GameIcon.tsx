import type { GameId } from '../../lib/games/catalog';

const HEART = 'M24 40C14 32.5 7 26.3 7 18.6 7 13.3 11 9.5 16 9.5c3.4 0 6.3 1.8 8 4.6 1.7-2.8 4.6-4.6 8-4.6 5 0 9 3.8 9 9.1C41 26.3 34 32.5 24 40z';
const PATELLA = 'M14 18c2.5-4.5 8-6.4 13-5.6 5.5.8 9.4 4.6 9.1 9-.4 5.5-3.9 12.6-8.4 17.9-1.7 2-4.9 2-6.6-.1C17.6 34.7 14.4 28.7 13.8 24c-.2-1.9.1-3.8.2-6z';

/** The game icons from the previews (18 Dec 2026), drawn in the app's own colours so they follow dark and light mode. */
export function GameIcon({ id, size }: { id: GameId; size: number }) {
  return (
    <div
      aria-hidden="true"
      className="grid flex-none place-items-center"
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.26), background: id === 'lives' || id === 'patella' ? 'var(--acc2s)' : 'var(--accs)' }}
    >
      <svg viewBox="0 0 48 48" width={size * 0.68} height={size * 0.68} fill="none" strokeLinecap="round" strokeLinejoin="round">
        {id === 'sprint' && (
          <>
            <path d="M5 13h26M5 24h18M5 35h30" stroke="var(--ink3)" strokeWidth="3" strokeDasharray="1 6" />
            <circle cx="33" cy="13" r="5" fill="var(--acc)" />
            <circle cx="25" cy="24" r="5" fill="var(--ink3)" />
            <circle cx="37" cy="35" r="5" fill="var(--ink3)" />
            <path d="M43 6v36" stroke="var(--ink)" strokeWidth="3" />
          </>
        )}
        {id === 'patella' && (
          <>
            <path d={PATELLA} fill="var(--pg)" stroke="var(--ink2)" strokeWidth="2" />
            <path d="M38 4l1.6 4.8L44 10l-4.4 1.6L38 16l-1.6-4.4L32 10l4.4-1.2z" fill="var(--acc2)" />
          </>
        )}
        {id === 'clue' && (
          <>
            <path d="M12 5v38M28 5v38M12 13h16M12 22h16M12 31h16M12 40h16" stroke="var(--ink2)" strokeWidth="3" />
            <circle cx="37" cy="12" r="8" fill="var(--acc)" />
            <path d="M34.6 9.6a2.6 2.6 0 1 1 3.4 2.5c-.7.3-1 .8-1 1.5v.6M37 17.2v.2" stroke="var(--onacc)" strokeWidth="2.4" />
          </>
        )}
        {id === 'tap' && (
          <>
            <circle cx="21" cy="21" r="15" stroke="var(--ink3)" strokeWidth="3" />
            <circle cx="21" cy="21" r="8.5" stroke="var(--acc)" strokeWidth="3" />
            <circle cx="21" cy="21" r="3.2" fill="var(--acc)" />
            <path d="M31 31l10 10M34 41h7v-7" stroke="var(--ink)" strokeWidth="3.4" />
          </>
        )}
        {id === 'lives' && (
          <>
            <path d={HEART} transform="translate(-3 10) scale(.5)" fill="var(--acc2)" />
            <path d={HEART} transform="translate(12 3) scale(.5)" fill="var(--acc2)" />
            <path d={HEART} transform="translate(27 10) scale(.5)" stroke="var(--ink3)" strokeWidth="3.5" />
          </>
        )}
      </svg>
    </div>
  );
}
