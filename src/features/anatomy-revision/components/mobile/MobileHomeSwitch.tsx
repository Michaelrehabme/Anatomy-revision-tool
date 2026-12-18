import { useNavigate } from 'react-router-dom';
import { ComingSoonSticker } from '../Games/GamesComingSoon';
import { RELEASED_GAMES } from '../../games/catalog';

/**
 * Revise | Games at the top of the phone's Today screen (owner, 18 Dec 2026):
 * games stay out of the bottom bar so it doesn't get crowded. Today opens on
 * Revise; Games is one tap away. Desktop has a Games tab in the sidebar instead.
 */
export function MobileHomeSwitch({ active }: { active: 'revise' | 'games' }) {
  const navigate = useNavigate();
  const item = (key: 'revise' | 'games', label: string, to: string) => {
    const on = key === active;
    return (
      <button
        type="button"
        onClick={() => !on && navigate(to)}
        aria-current={on ? 'page' : undefined}
        className="flex min-h-[40px] flex-1 items-center justify-center gap-2 rounded-full border-0 transition-colors duration-200"
        style={{
          font: `${on ? 600 : 500} 14.5px/1 var(--font-ui)`,
          background: on ? 'var(--acc-fill, var(--acc))' : 'transparent',
          color: on ? 'var(--onacc)' : 'var(--ink2)',
        }}
      >
        {label}
        {key === 'games' && !on && RELEASED_GAMES.length === 0 && <ComingSoonSticker small />}
      </button>
    );
  };
  return (
    <nav aria-label="Revise or games" className="flex gap-1 rounded-full p-1" style={{ background: 'var(--sf)', border: '1px solid var(--line)' }}>
      {item('revise', 'Revise', '/')}
      {item('games', 'Games', '/games')}
    </nav>
  );
}
