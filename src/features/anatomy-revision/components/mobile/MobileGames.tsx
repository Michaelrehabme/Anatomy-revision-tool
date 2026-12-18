import { useNavigate } from 'react-router-dom';
import { useAdminEntry } from '../../hooks/useAdminEntry';
import { MobileShell } from './MobileShell';
import type { MobileTab } from './MobileTabBar';
import { MobileHomeSwitch } from './MobileHomeSwitch';
import { GamesComingSoon } from '../Games/GamesComingSoon';

interface MobileGamesProps {
  onNavigateTab: (tab: MobileTab) => void;
  userId: string | null;
  guest?: boolean;
}

/** Phone games page, reached from the Revise | Games switch on Today (not a tab): coming soon, first game only (owner, 18 Dec 2026). */
export function MobileGames({ onNavigateTab, userId, guest = false }: MobileGamesProps) {
  const navigate = useNavigate();
  const isAdmin = useAdminEntry();
  return (
    <MobileShell tabs={{ active: 'today', onNavigate: onNavigateTab }}>
      <div className="flex flex-col px-6.5 pt-4.5 pb-7.5">
        <div className="mb-5">
          <MobileHomeSwitch active="games" />
        </div>
        <GamesComingSoon compact userId={userId} isAdmin={isAdmin} guest={guest} onOpen={(id) => navigate(`/games/${id}`)} />
      </div>
    </MobileShell>
  );
}
