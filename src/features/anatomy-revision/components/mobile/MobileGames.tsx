import { useNavigate } from 'react-router-dom';
import { MobileShell } from './MobileShell';
import type { MobileTab } from './MobileTabBar';
import { MobileHomeSwitch } from './MobileHomeSwitch';
import { GamesHub } from '../Games/GamesHub';

interface MobileGamesProps {
  onNavigateTab: (tab: MobileTab) => void;
  userId: string | null;
}

/** Phone games page, reached from the Revise | Games switch on Today (not a tab), owner 18 Dec 2026. */
export function MobileGames({ onNavigateTab, userId }: MobileGamesProps) {
  const navigate = useNavigate();
  return (
    <MobileShell tabs={{ active: 'today', onNavigate: onNavigateTab }}>
      <div className="flex flex-col px-6.5 pt-4.5 pb-7.5">
        <div className="mb-5">
          <MobileHomeSwitch active="games" />
        </div>
        <GamesHub compact userId={userId} onPlay={(id) => navigate(`/games/${id}`)} />
      </div>
    </MobileShell>
  );
}
