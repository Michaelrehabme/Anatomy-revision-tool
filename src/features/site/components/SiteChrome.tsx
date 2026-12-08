import { Link } from 'react-router-dom';
import { ABOUT_PATH, CONTACT, LOG_IN_HREF, SOCIALS, signUpHref, type SocialName } from '../data/siteLinks';

/**
 * The header and footer of the public pages (home and About), December 2026.
 *
 * Paul Little's review (8 Dec 2026) found the site hard to get around and
 * short of a "consumer feel": no way to reach anything but the sign-in, no
 * About, no sign of the social accounts. Kenhub and TeachMeAnatomy both open
 * with a menu and close with a full footer; this does the same at our size.
 *
 * LOG IN AND SIGN UP ARE ALWAYS IN VIEW. Both stay in the top bar at every
 * width; on a phone the page links drop to a second, scrollable row rather
 * than hiding behind a menu button, so nothing takes two taps.
 */

const NAV = [
  { label: 'Question types', to: '/#question-types' },
  { label: 'Pricing', to: '/pricing' },
  { label: 'About', to: ABOUT_PATH },
] as const;

const UNIVERSITIES_HREF = `mailto:${CONTACT}?subject=LocusMSK for universities`;

export function Wordmark({ size = 19 }: { size?: number }) {
  return (
    <span style={{ fontFamily: 'var(--font-display)', fontWeight: 600, fontSize: size, color: 'var(--ink)' }}>
      Locus<em style={{ fontWeight: 400 }}>MSK</em>
    </span>
  );
}

function NavLinks({ compact }: { compact?: boolean }) {
  const style = { color: 'var(--ink2)', textDecoration: 'none', whiteSpace: 'nowrap' as const };
  return (
    <>
      {NAV.map((item) =>
        item.to.startsWith('/#') ? (
          <a key={item.label} href={item.to} style={style}>
            {item.label}
          </a>
        ) : (
          <Link key={item.label} to={item.to} style={style}>
            {item.label}
          </Link>
        ),
      )}
      <a href={UNIVERSITIES_HREF} style={style}>
        {compact ? 'Universities' : 'For universities'}
      </a>
    </>
  );
}

export function SiteHeader() {
  return (
    <header className="px-6 pb-3 pt-5 md:pb-5" style={{ borderBottom: '1px solid var(--line)' }}>
      <div className="mx-auto flex items-center justify-between gap-4" style={{ maxWidth: 1080 }}>
        <Link to="/" className="flex items-center gap-2.5" style={{ textDecoration: 'none' }} aria-label="LocusMSK home">
          <img src="/favicon.svg" alt="" width={26} height={26} />
          <Wordmark />
        </Link>
        <nav aria-label="Site" className="hidden items-center gap-6 md:flex" style={{ font: '400 14.5px/1 var(--font-ui)' }}>
          <NavLinks />
        </nav>
        <div className="flex items-center gap-2.5">
          <Link
            to={LOG_IN_HREF}
            style={{
              font: '500 14px/1 var(--font-ui)',
              padding: '9px 13px',
              color: 'var(--ink)',
              textDecoration: 'none',
              border: '1.2px solid var(--line-strong)',
              borderRadius: 3,
              whiteSpace: 'nowrap',
            }}
          >
            Log in
          </Link>
          <Link
            to={signUpHref()}
            style={{
              font: '500 14px/1 var(--font-ui)',
              padding: '10px 14px',
              background: 'var(--acc-fill)',
              color: 'var(--onacc)',
              textDecoration: 'none',
              borderRadius: 3,
              whiteSpace: 'nowrap',
            }}
          >
            Sign up free
          </Link>
        </div>
      </div>
      <nav
        aria-label="Site"
        className="mx-auto mt-3 flex gap-5 overflow-x-auto md:hidden"
        style={{ maxWidth: 1080, font: '400 14px/1 var(--font-ui)', paddingBottom: 2 }}
      >
        <NavLinks compact />
      </nav>
    </header>
  );
}

function SocialIcon({ name }: { name: SocialName }) {
  const common = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': true } as const;
  switch (name) {
    case 'Instagram':
      return (
        <svg {...common} fill="none" stroke="currentColor" strokeWidth={1.8}>
          <rect x="3" y="3" width="18" height="18" rx="5" />
          <circle cx="12" cy="12" r="4.2" />
          <circle cx="17.4" cy="6.6" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'TikTok':
      return (
        <svg {...common}>
          <path d="M16.6 3c.4 2.2 1.8 3.7 4 3.9v3.2c-1.5 0-2.9-.4-4-1.1v6.3a6.1 6.1 0 1 1-6.1-6.1c.3 0 .6 0 .9.1v3.3a2.9 2.9 0 1 0 2 2.7V3h3.2z" />
        </svg>
      );
    case 'LinkedIn':
      return (
        <svg {...common}>
          <path d="M4.5 3.5a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM3 9h3v12H3zM9 9h2.9v1.7c.5-.9 1.7-1.9 3.6-1.9 3.1 0 3.9 2 3.9 4.7V21h-3v-6.7c0-1.5-.3-2.8-1.9-2.8-1.7 0-2.5 1.1-2.5 2.9V21H9z" />
        </svg>
      );
  }
}

const FOOTER_LINKS = [
  { label: 'About', to: ABOUT_PATH },
  { label: 'Pricing', to: '/pricing' },
  { label: 'Try ten questions', to: '/try' },
  { label: 'Sources', to: '/sources' },
  { label: 'Corrections', to: '/corrections' },
  { label: 'Privacy', to: '/privacy' },
  { label: 'Terms', to: '/terms' },
  { label: 'Accessibility', to: '/accessibility' },
  { label: 'Refunds', to: '/refunds' },
  { label: 'Attributions', to: '/attributions' },
] as const;

export function SiteFooter() {
  return (
    <footer className="px-6 py-10" style={{ borderTop: '1px solid var(--line)', background: 'var(--sf)' }}>
      <div className="mx-auto grid gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]" style={{ maxWidth: 1080 }}>
        <div>
          <Wordmark size={17} />
          <div className="mt-1.5" style={{ font: '400 13px/1.5 var(--font-ui)', color: 'var(--ink3)' }}>
            Musculoskeletal anatomy revision, built by a sport rehab student.
          </div>
          <div className="mt-4" style={{ font: '500 13px/1 var(--font-ui)', color: 'var(--ink)' }}>
            Follow us for daily anatomy questions
          </div>
          <ul className="mt-3 flex gap-2.5" style={{ listStyle: 'none', padding: 0, margin: '12px 0 0' }}>
            {SOCIALS.map((social) => (
              <li key={social.name}>
                <a
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`LocusMSK on ${social.name}`}
                  className="grid place-items-center"
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: '50%',
                    border: '1.2px solid var(--line-strong)',
                    color: 'var(--ink)',
                  }}
                >
                  <SocialIcon name={social.name} />
                </a>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-3" style={{ font: '400 13.5px/1 var(--font-ui)' }}>
            <a href={UNIVERSITIES_HREF} style={{ color: 'var(--accd)', textDecoration: 'none', fontWeight: 500 }}>
              For universities
            </a>
            {FOOTER_LINKS.map((link) => (
              <Link key={link.label} to={link.to} style={{ color: 'var(--ink2)', textDecoration: 'none' }}>
                {link.label}
              </Link>
            ))}
          </nav>
          <p className="mt-6" style={{ font: '400 13px/1.6 var(--font-ui)', color: 'var(--ink3)', margin: '24px 0 0' }}>
            Questions? Email{' '}
            <a href={`mailto:${CONTACT}`} style={{ color: 'var(--accd)' }}>
              {CONTACT}
            </a>{' '}
            and a person will answer. © 2026 LocusMSK
          </p>
        </div>
      </div>
    </footer>
  );
}
