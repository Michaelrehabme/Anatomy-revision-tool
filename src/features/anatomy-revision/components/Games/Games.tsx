import { AppShell } from '../shell/AppShell';
import { NavSidebar, type NavSection } from '../shell/NavSidebar';
import { useNavigate } from 'react-router-dom';
import { useAdminEntry } from '../../hooks/useAdminEntry';
import { GamesComingSoon } from './GamesComingSoon';

interface GamesProps {
  onNavigate: (section: NavSection) => void;
  userId: string | null;
  guest?: boolean;
}

/** Desktop Games tab: the hub. Unreleased games are admin-only (lib/games/catalog.ts RELEASED). */
export function Games({ onNavigate, userId, guest = false }: GamesProps) {
  const navigate = useNavigate();
  const isAdmin = useAdminEntry();
  return (
    <AppShell sidebar={<NavSidebar active="games" onNavigate={onNavigate} />}>
      <div className="px-16 pt-[72px] pb-12">
        <GamesComingSoon userId={userId} isAdmin={isAdmin} guest={guest} onOpen={(id) => navigate(`/games/${id}`)} />
      </div>
    </AppShell>
  );
}
