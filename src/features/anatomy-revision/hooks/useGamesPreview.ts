import { gamesPreview } from '../games/catalog';
import { useCurrentRole } from '../../roles/useCurrentRole';

/**
 * Whether every game is playable for this person: local and preview builds,
 * and the admin account on the live site (owner, 19 Dec 2026), so games can
 * be tried live before any is released. Students see only what
 * RELEASED_GAMES holds.
 *
 * `loading` is true while the role is still resolving, so a game page does
 * not send the admin back to Games before it knows who they are.
 *
 * Imported as '../../roles/useCurrentRole' for the demo alias: see
 * hooks/useAdminEntry.ts. The public demo's stand-in says everyone is an
 * admin, so the demo is excluded here as it is there.
 */
export function useGamesPreview(): { preview: boolean; loading: boolean } {
  const { isAdmin, loading } = useCurrentRole();
  const publicDemo = import.meta.env.VITE_PUBLIC_DEMO === '1';
  if (gamesPreview()) return { preview: true, loading: false };
  return { preview: isAdmin && !loading && !publicDemo, loading };
}
