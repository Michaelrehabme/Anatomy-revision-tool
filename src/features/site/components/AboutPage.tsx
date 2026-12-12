import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { SiteFooter, SiteHeader } from './SiteChrome';
import { CONTACT, signUpHref } from '../data/siteLinks';

/**
 * /about — who makes LocusMSK and why (December 2026).
 *
 * Asked for by Rory after Paul Little's review (8 Dec 2026): a visitor could
 * not find out who was behind the app, and "built by a sport rehab student"
 * is the one thing no competitor can say. Public like the legal pages: it
 * reads no account and must not bounce a cold visitor into onboarding (see
 * the gate in App.tsx).
 *
 * DRAFT WORDING. Every sentence is Rory's own reason as he has given it in
 * the project; he is to put it in his own words before it ships.
 */

const prose = { font: '400 16.5px/1.7 var(--font-ui)', color: 'var(--ink2)', margin: 0 } as const;
const h2 = {
  fontFamily: 'var(--font-display)',
  fontWeight: 500,
  fontSize: 'clamp(22px, 3vw, 28px)',
  letterSpacing: '-.015em',
  lineHeight: 1.2,
  color: 'var(--ink)',
  margin: 0,
} as const;

const REASONS = [
  ['I’m a student too', 'I sit the same exams and go on the same placements as the people using it, so I know what actually helps and what gets ignored. Every feature started as something I or a coursemate needed.'],
  ['The good resources cost too much', 'The best-known anatomy platforms are priced for medical students, and the free ones are a scattered mix of decks and videos with no plan behind them.'],
  ['Atlases show you, but never test you', 'Looking at a labelled picture feels like learning until the exam asks you to find it. I wanted every picture to be a question.'],
  ['I hate writing notes', 'I would rather spend ten minutes answering questions than an hour copying out origins and insertions.'],
  ['I didn’t want to decide what to revise', 'The app picks each day’s questions, makes them harder as you learn, and brings back what you are about to forget.'],
  ['It has to fit in my pocket', 'Twenty questions between gym sets, on the bus, or on placement, even with no signal.'],
] as const;

export default function AboutPage() {
  useEffect(() => {
    document.title = 'About · LocusMSK';
  }, []);

  return (
    <div style={{ background: 'var(--pg)', minHeight: '100vh' }}>
      <SiteHeader />
      <main>
        <section className="px-6 pb-12 pt-10 md:pb-16 md:pt-16">
          <div className="mx-auto grid items-center gap-10 md:grid-cols-[minmax(0,1.1fr)_minmax(0,.9fr)] md:gap-14" style={{ maxWidth: 1080 }}>
            <div>
              <div style={{ font: '500 10px/1 var(--font-mono)', letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--ink3)' }}>
                About LocusMSK
              </div>
              <h1
                className="mt-3"
                style={{
                  fontFamily: 'var(--font-display)',
                  fontWeight: 500,
                  fontSize: 'clamp(34px, 5.4vw, 52px)',
                  letterSpacing: '-.03em',
                  lineHeight: 1.06,
                  margin: '12px 0 0',
                  color: 'var(--ink)',
                }}
              >
                Built by a sport rehab student, for students like me.
              </h1>
              <p className="mt-5" style={{ ...prose, margin: '20px 0 0', maxWidth: 560 }}>
                I’m Michael, a second-year Sport Rehabilitation student at the University of Salford. I also run my own
                massage business, so I use this anatomy every week, not just in exams.
              </p>
              <p className="mt-4" style={{ ...prose, margin: '16px 0 0', maxWidth: 560 }}>
                LocusMSK is the revision tool I wanted in first year and couldn’t find.
              </p>
            </div>
            <img
              src="/about/founder.webp"
              alt="Michael, the founder of LocusMSK, in his Salford sport rehabilitation shirt"
              width={720}
              height={720}
              style={{ width: '100%', maxWidth: 420, borderRadius: 6, display: 'block', justifySelf: 'center' }}
            />
          </div>
        </section>

        <section className="px-6 py-12 md:py-16" style={{ borderTop: '1px solid var(--line)', background: 'var(--sf)' }}>
          <div className="mx-auto" style={{ maxWidth: 1080 }}>
            <h2 style={h2}>Why I made it</h2>
            <div className="mt-7 grid gap-x-10 gap-y-7 md:grid-cols-2">
              {REASONS.map(([title, body]) => (
                <div key={title} style={{ borderLeft: '3px solid var(--acc)', paddingLeft: 16 }}>
                  <div style={{ font: '600 16.5px/1.35 var(--font-ui)', color: 'var(--ink)' }}>{title}</div>
                  <p className="mt-1.5" style={{ ...prose, fontSize: 15.5, margin: '6px 0 0' }}>
                    {body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="px-6 py-12 md:py-16" style={{ borderTop: '1px solid var(--line)' }}>
          <div className="mx-auto grid gap-10 md:grid-cols-2" style={{ maxWidth: 1080 }}>
            <div>
              <h2 style={h2}>Checked, not just written</h2>
              <p className="mt-4" style={{ ...prose, margin: '16px 0 0' }}>
                Early feedback from the profession was clear: good idea, but every fact needs checking. So every origin, insertion,
                nerve and action now links to the textbook or paper it came from, and when something is corrected it goes on a
                public list.
              </p>
              <p className="mt-4" style={{ font: '400 15px/1.6 var(--font-ui)', margin: '16px 0 0' }}>
                <Link to="/sources" style={{ color: 'var(--accd)' }}>See the sources</Link>
                {' · '}
                <Link to="/corrections" style={{ color: 'var(--accd)' }}>See the corrections</Link>
              </p>
            </div>
            <div>
              <h2 style={h2}>Where it’s going</h2>
              <p className="mt-4" style={{ ...prose, margin: '16px 0 0' }}>
                Students on sport rehab, sports therapy and physiotherapy courses across the UK are using it now. Next is working
                with course teams, so a whole cohort can revise together, and adding more of what MSK exams test.
              </p>
              <p className="mt-4" style={{ ...prose, margin: '16px 0 0' }}>
                If you teach on one of these courses, or you have an idea, I’d love to hear from you:{' '}
                <a href={`mailto:${CONTACT}`} style={{ color: 'var(--accd)' }}>
                  {CONTACT}
                </a>
                .
              </p>
            </div>
          </div>
        </section>

        <section className="px-6 py-12 md:py-14" style={{ borderTop: '1px solid var(--line)', background: 'var(--sf)' }}>
          <div className="mx-auto flex flex-wrap items-center justify-between gap-5" style={{ maxWidth: 1080 }}>
            <div style={{ font: '500 22px/1.3 var(--font-display)', color: 'var(--ink)' }}>Ten minutes a day. Try it free.</div>
            <div className="flex flex-wrap items-center gap-4">
              <Link
                to={signUpHref()}
                style={{ font: '500 15px/1 var(--font-ui)', padding: '14px 22px', background: 'var(--acc-fill)', color: 'var(--onacc)', textDecoration: 'none', borderRadius: 3 }}
              >
                Sign up free
              </Link>
              <Link to="/try" style={{ font: '400 14.5px/1 var(--font-ui)', color: 'var(--accd)' }}>
                Or try ten questions first
              </Link>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
