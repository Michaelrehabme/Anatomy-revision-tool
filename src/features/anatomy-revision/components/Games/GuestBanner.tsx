/**
 * The Games pages' own advert, shown to guests only: what a free account
 * adds, and a way to make one. Our own message, so no tracking and no cookie
 * consent (owner chose this over third-party ads, 18 Dec 2026).
 */
export function GuestBanner({ compact, onSignUp, after }: { compact: boolean; onSignUp: () => void; after?: boolean }) {
  return (
    <aside
      className={`${compact ? 'p-4' : 'max-w-[560px] p-5'} flex flex-col gap-3 rounded-[14px]`}
      style={{ background: 'var(--accs)', border: '1px solid var(--acc)' }}
      aria-label="Make a free account"
    >
      <div style={{ fontFamily: 'var(--font-display)', fontWeight: 500, fontSize: compact ? 19 : 22, color: 'var(--ink)' }}>
        {after ? 'Enjoyed that? Keep your progress.' : 'You’re playing as a guest'}
      </div>
      <p className="m-0 text-[14.5px] leading-snug" style={{ color: 'var(--ink2)' }}>
        {after
          ? 'Nothing from this game was saved. A free account keeps your answers in your reviews, lets you pick your free region and unlocks every game.'
          : 'Guests get one game on one region, and nothing is saved. A free account unlocks every game, saves your progress and lets you pick your free region.'}
      </p>
      <button
        type="button"
        onClick={onSignUp}
        className="min-h-[44px] self-start rounded-[12px] px-5"
        style={{ background: 'var(--acc-fill, var(--acc))', color: 'var(--onacc)', font: '600 15px/1 var(--font-ui)' }}
      >
        Make a free account
      </button>
    </aside>
  );
}
