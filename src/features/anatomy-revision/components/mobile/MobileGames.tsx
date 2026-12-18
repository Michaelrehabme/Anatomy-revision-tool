import { useNavigate } from 'react-router-dom';
import { MobileShell } from './MobileShell';
import type { MobileTab } from './MobileTabBar';
import { MobileHomeSwitch } from './MobileHomeSwitch';
import { GamesHub } from '../Games/GamesHub';

interface MobileGamesProps {
  onNavigateTab: (tab: MobileTab) => void;
  userId: string | null;
  /** No account yet: the guest taster (one game, our own sign-up banner). */
  guest?: boolean;
}

/** Phone games page, reached from the Revise | Games switch on Today (not a tab), owner 18 Dec 2026. */
export function MobileGames({ onNavigateTab, userId, guest = false }: MobileGamesProps) {
  const onSignUp = () => navigate('/account');
  const navigate = useNavigate();
  return (
    <MobileShell tabs={{ active: 'today', onNavigate: onNavigateTab }}>
      <div className="flex flex-col px-6.5 pt-4.5 pb-7.5">
        <div className="mb-5">
          <MobileHomeSwitch active="games" />
        </div>
        <GamesHub guest={guest} onSignUp={onSignUp} compact userId={userId} onPlay={(id) => navigate(`/games/${id}`)} />
      </div>
    </MobileShell>
  );
}
