import type { Player } from '../../games/bots';
import { PlayerPiece } from './pieces';

/**
 * Sprint Lane's track: one lane per player, pieces sliding towards the line
 * (concepts doc, "What players move along"). The slide and the hop are CSS,
 * and stop under reduced motion.
 */
export function Track({ players, distance, finish, gained, compact }: { players: Player[]; distance: Record<string, number>; finish: number; gained: Record<string, number>; compact: boolean }) {
  const size = compact ? 28 : 36;
  return (
    <div className="flex flex-col gap-1.5" aria-label="Race standings">
      <style>{`
        @keyframes lane-hop{30%{transform:translateY(-9px) rotate(-10deg)}60%{transform:translateY(0) rotate(5deg)}}
        @keyframes lane-gain{from{opacity:1;transform:translateY(0)}to{opacity:0;transform:translateY(-14px)}}
        @media (prefers-reduced-motion: reduce){.lane-piece{transition:none!important;animation:none!important}.lane-gain{animation:none!important}}
      `}</style>
      {players.map((p) => {
        const share = Math.min(1, (distance[p.id] ?? 0) / finish);
        const gain = gained[p.id] ?? 0;
        return (
          <div key={p.id} className="grid items-center gap-2" style={{ gridTemplateColumns: compact ? '78px 1fr' : '150px 1fr', height: size + 8 }}>
            <span className="truncate" style={{ font: `${p.you ? 600 : 400} ${compact ? 12 : 14}px/1.2 var(--font-ui)`, color: p.you ? 'var(--ink)' : 'var(--ink2)' }}>
              {compact && !p.you ? <><span aria-hidden="true">{p.name.replace(/^Bot · \w+ ?/, 'Bot ').trim()}</span><span className="sr-only">{p.name}</span></> : p.name}
              <span className="sr-only">: {distance[p.id] ?? 0} m</span>
            </span>
            <div className="relative h-full" style={{ borderBottom: '2px dashed var(--line)' }}>
              <div className="absolute top-0 right-0 bottom-[-2px] w-[5px]" style={{ background: 'repeating-linear-gradient(var(--ink) 0 5px, transparent 5px 10px)' }} aria-hidden="true" />
              <div
                className="lane-piece absolute top-1"
                style={{ left: `calc(${share * 100}% - ${share * (size + 6)}px)`, transition: 'left .9s cubic-bezier(.3,1.4,.5,1)' }}
                aria-hidden="true"
              >
                <div key={`${p.id}-${distance[p.id] ?? 0}`} className="lane-piece" style={{ animation: gain > 0 ? 'lane-hop .45s ease-out' : undefined }}>
                  <PlayerPiece piece={p.piece} you={p.you} size={size} />
                </div>
                {gain > 0 && (
                  <span key={`g-${distance[p.id] ?? 0}`} className="lane-gain absolute -top-3 left-full ml-1" style={{ font: '600 12px/1 var(--font-ui)', color: 'var(--accd)', animation: 'lane-gain 1s ease-out forwards' }}>
                    +{gain}
                  </span>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
