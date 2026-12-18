import { MobileShell } from './MobileShell';
import type { MobileTab } from './MobileTabBar';
import { GamesComingSoon } from '../Games/GamesComingSoon';

interface MobileGamesProps {
  onNavigateTab: (tab: MobileTab) => void;
}

/** Phone Games tab: coming soon, first game only (owner, 18 Dec 2026). */
export function MobileGames({ onNavigateTab }: MobileGamesProps) {
  return (
    <MobileShell tabs={{ active: 'games', onNavigate: onNavigateTab }}>
      <div className="flex flex-col px-6.5 pt-6 pb-7.5">
        <GamesComingSoon compact />
      </div>
    </MobileShell>
  );
}
