/**
 * The "Coming soon" sticker and the early-testers link, shared by the Games
 * page (GamesHub.tsx) and the phone's Revise | Games switch. Concepts doc:
 * https://claude.ai/artifact/9vETfCex5fT9RwE3KHTG2K
 */
export const INSTAGRAM_URL = 'https://www.instagram.com/nearys_sportrehab/';

export function ComingSoonSticker({ small = false }: { small?: boolean }) {
  return (
    <span
      className="inline-flex flex-none items-center rounded-full"
      style={{
        font: `600 ${small ? 9.5 : 11}px/1 var(--font-mono)`,
        letterSpacing: '.12em',
        textTransform: 'uppercase',
        padding: small ? '4px 7px' : '6px 10px',
        background: 'var(--accs)',
        color: 'var(--accd)',
        border: '1px solid var(--acc)',
      }}
    >
      {small ? 'Soon' : 'Coming soon'}
    </span>
  );
}
