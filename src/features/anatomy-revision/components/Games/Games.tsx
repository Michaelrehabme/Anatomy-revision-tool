import { AppShell } from '../shell/AppShell';
import { NavSidebar, type NavSection } from '../shell/NavSidebar';
import { GamesComingSoon } from './GamesComingSoon';

interface GamesProps {
  onNavigate: (section: NavSection) => void;
}

/** Desktop Games tab: coming soon, first game only (owner, 18 Dec 2026). */
export function Games({ onNavigate }: GamesProps) {
  return (
    <AppShell sidebar={<NavSidebar active="games" onNavigate={onNavigate} />}>
      <div className="px-16 pt-[72px] pb-12">
        <GamesComingSoon />
      </div>
    </AppShell>
  );
}
