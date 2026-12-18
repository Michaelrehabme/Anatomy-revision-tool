/**
 * The Games tab before any game is out (owner, 18 Dec 2026): a "Coming soon"
 * sticker and the first game to be released, Sprint Lane, and nothing else.
 * Later games are added here one at a time as each is released, so the tab
 * never lists a game nobody can play yet beyond the next one. Concepts doc:
 * https://claude.ai/artifact/9vETfCex5fT9RwE3KHTG2K
 */
export const INSTAGRAM_URL = 'https://www.instagram.com/nearys_sportrehab/';

export function ComingSoonSticker({ small = false }: { small?: boolean }) {
  return (
    <span
      className="inline-flex flex-none items-center rounded-full"
      style={{
        font: `600 ${small ? 9.5 : 11}px/1 var(--font-mono)`,
        letterSpacing: '.12em',
        textTransform: 'uppercase',
        padding: small ? '4px 7px' : '6px 10px',
        background: 'var(--accs)',
        color: 'var(--accd)',
        border: '1px solid var(--acc)',
      }}
    >
      {small ? 'Soon' : 'Coming soon'}
    </span>
  );
}

/** Racing lanes to a finish line: the Sprint Lane icon from the game previews. */
function SprintLaneIcon({ size }: { size: number }) {
  return (
    <div
      aria-hidden="true"
      className="grid flex-none place-items-center"
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.26), background: 'var(--accs)' }}
    >
      <svg viewBox="0 0 48 48" width={size * 0.68} height={size * 0.68} fill="none" strokeLinecap="round">
        <path d="M5 13h26M5 24h18M5 35h30" stroke="var(--ink3)" strokeWidth="3" strokeDasharray="1 6" />
        <circle cx="33" cy="13" r="5" fill="var(--acc)" />
        <circle cx="25" cy="24" r="5" fill="var(--ink3)" />
        <circle cx="37" cy="35" r="5" fill="var(--ink3)" />
        <path d="M43 6v36" stroke="var(--ink)" strokeWidth="3" />
      </svg>
    </div>
  );
}

export function GamesComingSoon({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex flex-col">
      <div className="flex flex-wrap items-center gap-3">
        <h1
          style={{
            fontFamily: 'var(--font-display)',
            fontWeight: 500,
            fontSize: compact ? 30 : 52,
            lineHeight: 1.02,
            letterSpacing: compact ? '-.02em' : '-.026em',
            margin: 0,
          }}
        >
          Games
        </h1>
        <ComingSoonSticker />
      </div>
      <p className={compact ? 'mt-2 text-[14.5px] leading-snug' : 'mt-4 max-w-[560px] text-lg leading-relaxed'} style={{ color: 'var(--ink2)' }}>
        Quick quiz games built from the questions you already revise. Play against bots on your own, or with your class.
      </p>

      <div
        className={`${compact ? 'mt-6 p-4' : 'mt-10 max-w-[560px] p-6'} flex flex-col gap-4 rounded-[14px]`}
        style={{ background: 'var(--sf)', border: '1px solid var(--line)' }}
      >
        <div className="flex items-center gap-4">
          <SprintLaneIcon size={compact ? 56 : 72} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span style={{ fontFamily: 'var(--font-display)', fontWeight: 500, fontSize: compact ? 20 : 24 }}>Sprint Lane</span>
              <ComingSoonSticker small />
            </div>
            <div className="mt-1" style={{ font: '400 12px/1.3 var(--font-mono)', color: 'var(--ink3)' }}>
              Solo against bots, or with your class
            </div>
          </div>
        </div>
        <p className={compact ? 'text-[14px] leading-snug' : 'text-base leading-relaxed'} style={{ color: 'var(--ink2)', margin: 0 }}>
          A race down your own lane. Each right answer moves you forward, and a quick right answer moves you further. First to the finish wins.
        </p>
      </div>

      <p className={compact ? 'mt-5 text-[13.5px] leading-snug' : 'mt-6 max-w-[560px] text-[15px] leading-relaxed'} style={{ color: 'var(--ink3)' }}>
        Want to try it before it's out?{' '}
        <a href={INSTAGRAM_URL} target="_blank" rel="noreferrer" style={{ color: 'var(--accd)' }}>
          Message us on Instagram
        </a>{' '}
        to join the early testers.
      </p>
    </div>
  );
}
