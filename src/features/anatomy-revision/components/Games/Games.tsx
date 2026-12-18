import { useNavigate } from 'react-router-dom';
import { AppShell } from '../shell/AppShell';
import { NavSidebar, type NavSection } from '../shell/NavSidebar';
import { GamesHub } from './GamesHub';

interface GamesProps {
  onNavigate: (section: NavSection) => void;
  userId: string | null;
}

/** Desktop Games tab: the games hub (owner, 18 Dec 2026). */
export function Games({ onNavigate, userId }: GamesProps) {
  const navigate = useNavigate();
  return (
    <AppShell sidebar={<NavSidebar active="games" onNavigate={onNavigate} />}>
      <div className="px-16 pt-[72px] pb-12">
        <GamesHub compact={false} userId={userId} onPlay={(id) => navigate(`/games/${id}`)} />
      </div>
    </AppShell>
  );
}
