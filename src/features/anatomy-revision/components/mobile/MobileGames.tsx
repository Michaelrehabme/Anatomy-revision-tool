import { MobileShell } from './MobileShell';
import type { MobileTab } from './MobileTabBar';
import { MobileHomeSwitch } from './MobileHomeSwitch';
import { GamesComingSoon } from '../Games/GamesComingSoon';

interface MobileGamesProps {
  onNavigateTab: (tab: MobileTab) => void;
}

/** Phone games page, reached from the Revise | Games switch on Today (not a tab): coming soon, first game only (owner, 18 Dec 2026). */
export function MobileGames({ onNavigateTab }: MobileGamesProps) {
  return (
    <MobileShell tabs={{ active: 'today', onNavigate: onNavigateTab }}>
      <div className="flex flex-col px-6.5 pt-4.5 pb-7.5">
        <div className="mb-5">
          <MobileHomeSwitch active="games" />
        </div>
        <GamesComingSoon compact />
      </div>
    </MobileShell>
  );
}
