import { useTrackStep } from '../../feedback/useTrackStep';
import { InstagramStrip } from './InstagramStrip';
import { useState } from 'react';
import { InstallStrip } from '../../pwa/InstallStrip';
import { Link } from 'react-router-dom';
import { CLAIM_HREF, CODE_OFFER, codeOfferOpen } from '../../billing/lib/codeOffer';
import { QuestionLadderDemo } from './QuestionLadderDemo';
import { SiteFooter, SiteHeader } from './SiteChrome';
import { ABOUT_PATH, CONTACT } from '../data/siteLinks';
import { DEMO_HIGHLIGHT } from './QuestionLadderDemo';

/**
 * The public home page (CR-028): what the product is, and the shortest way in.
 *
 * Built from the design handoff's LocusMSK Home page, using the app's own
 * tokens rather than the handoff's hardcoded hexes — the palette is already
 * the brand, so a page that repeated the colours literally would drift the
 * first time one changed.
 *
 * CUT DOWN, 28 OCTOBER 2026. The owner found the page too much for a first
 * visit, and signing up the main thing keeping students away. It went from
 * seven sections to four: the access code first (printed openly, the owner's
 * decision), one sample question, one line on prices and three questions.
 * The institutions pitch is now a footer link. While the code is open, every
 * "Claim" goes to /pricing?code=…, which opens on the code and the account
 * step (billing/ClaimCodePanel.tsx). When it ends the banner and the
 * code-first wording come down by themselves (lib/codeOffer.ts) and the page
 * leads with the free area again.
 *
 * THE SAMPLE QUESTION USES REAL PLATES. The four images are the same
 * Z-Anatomy renders the app serves from /anatomy/muscles/ — each muscle's
 * highlight picture at the angle where it shows largest, which is the one its
 * own card opens on — not screenshots or mock-ups. It also means the sample
 * cannot drift from the product: if the renders change, this changes with them.
 *
 * Shown only to a visitor who has not been through onboarding, and only when
 * an admin has switched it on — see data/siteSettings.ts.
 */

const PRICING = {
  monthly: '£7.99',
  annual: '£63.99',
} as const;



function faqs(codeOpen: boolean) {
  return [
    codeOpen
      ? {
          q: `What happens on ${CODE_OFFER.untilLabel}?`,
          a: 'Your full access ends, and nothing is charged because you never gave a card. You then choose one area to keep for free, for good, and all your progress stays. Subscribe if you want every region back.',
        }
      : {
          q: 'What do I actually get for free?',
          a: 'One full body area of your choosing — every structure in it and every question format. Not a trial: it does not expire, and we do not ask for a card. You can change the area once, after 30 days.',
        },
    {
      q: 'Which courses is it for?',
      a: 'Any course that teaches the musculoskeletal syllabus: physiotherapy, sports therapy, sport rehabilitation, osteopathy, chiropractic and medicine. It covers 122 muscles across nine regions, plus the bones, landmarks, joints and ligaments.',
    },
    {
      q: 'Is there a discount for studying with friends?',
      a: 'Yes. Sign up as a group of 5 and you each get 20% off; a group of 10 gets 30% off. Message @nearys_sportrehab on Instagram for your group’s code.',
    },
    {
      q: 'Does it work offline?',
      a: 'Yes. Download an area’s pictures before you set off, and your progress syncs when you are back online.',
    },
  ];
}

function Section({ children, id }: { children: React.ReactNode; id?: string }) {
  return (
    <section id={id} className="px-6 py-14 md:py-20">
      <div className="mx-auto" style={{ maxWidth: 1080 }}>
        {children}
      </div>
    </section>
  );
}

function Eyebrow({ children, id }: { children: React.ReactNode; id?: string }) {
  return (
    <div
      id={id}
      style={{
        font: '500 10px/1 var(--font-mono)',
        letterSpacing: '.14em',
        textTransform: 'uppercase',
        color: 'var(--ink3)',
      }}
    >
      {children}
    </div>
  );
}

function Heading({ children }: { children: React.ReactNode }) {
  return (
    <h2
      className="mt-3"
      style={{
        fontFamily: 'var(--font-display)',
        fontWeight: 500,
        fontSize: 'clamp(26px, 4vw, 36px)',
        letterSpacing: '-.02em',
        lineHeight: 1.12,
        margin: 0,
        color: 'var(--ink)',
      }}
    >
      {children}
    </h2>
  );
}

function PrimaryLink({ to, children, small }: { to: string; children: React.ReactNode; small?: boolean }) {
  return (
    <Link
      to={to}
      style={{
        font: `500 ${small ? 13.5 : 15}px/1 var(--font-ui)`,
        padding: small ? '9px 14px' : '14px 22px',
        background: 'var(--acc-fill)',
        color: 'var(--onacc)',
        textDecoration: 'none',
        display: 'inline-block',
        borderRadius: 3,
      }}
    >
      {children}
    </Link>
  );
}

function CodeChip() {
  return (
    <span
      style={{
        font: '600 14px/1 var(--font-ui)',
        letterSpacing: '.06em',
        background: 'var(--pg)',
        color: 'var(--ink)',
        border: '1.2px dashed var(--acc)',
        padding: '6px 9px',
        borderRadius: 3,
        whiteSpace: 'nowrap',
      }}
    >
      {CODE_OFFER.code}
    </span>
  );
}


/**
 * The hero picture: a phone showing a typed question on a real plate. The
 * plate is the demo muscle's own render (QuestionLadderDemo), so a re-render
 * shows here too; the screen around it is drawn, not a screenshot.
 */
function PhonePreview() {
  return (
    <div className="mx-auto hidden w-full md:block" style={{ maxWidth: 330 }} aria-hidden>
      <div style={{ borderRadius: 34, padding: 10, background: 'var(--ink)', boxShadow: '0 24px 60px rgba(31,42,68,.28)' }}>
        <div style={{ borderRadius: 26, overflow: 'hidden', background: 'var(--pg)' }}>
          <div className="flex items-center justify-between px-4 pb-2 pt-4" style={{ font: '500 11px/1 var(--font-mono)', color: 'var(--ink3)' }}>
            <span>TODAY · 7 / 20</span>
            <span style={{ color: 'var(--accd)' }}>INTERMEDIATE</span>
          </div>
          <div className="mx-4" style={{ height: 4, borderRadius: 2, background: 'var(--line)' }}>
            <div style={{ width: '35%', height: 4, borderRadius: 2, background: 'var(--acc)' }} />
          </div>
          <img src={DEMO_HIGHLIGHT} alt="" style={{ width: '100%', display: 'block', marginTop: 8 }} />
          <div className="px-4 pb-5">
            <div style={{ font: '500 16px/1.3 var(--font-display)', color: 'var(--ink)' }}>Name the muscle shown in blue.</div>
            <div className="mt-1" style={{ font: '400 12.5px/1.4 var(--font-ui)', color: 'var(--ink3)' }}>Hint: starts with D, 7 letters.</div>
            <div className="mt-3" style={{ font: '400 15px/1 var(--font-ui)', padding: '11px 10px', border: '1.2px solid var(--acc)', borderRadius: 3, color: 'var(--ink)' }}>
              Delt
              <span style={{ borderLeft: '1.5px solid var(--ink)', marginLeft: 1 }} />
            </div>
            <div className="mt-2.5 text-center" style={{ font: '500 14px/1 var(--font-ui)', padding: '12px 0', background: 'var(--acc-fill)', color: 'var(--onacc)', borderRadius: 3 }}>
              Check
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Each number here has a row in docs/CLAIMS.md, checked by validate-content. */
const FIGURES = [
  ['484', 'structures, neck to toes'],
  ['122', 'muscles, each with a locate question'],
  ['9', 'body areas'],
  ['Every', 'fact linked to its source'],
] as const;

function Figures() {
  return (
    <div style={{ borderTop: '1px solid var(--line)', borderBottom: '1px solid var(--line)', background: 'var(--sf)' }}>
      <dl className="mx-auto grid grid-cols-2 gap-6 px-6 py-8 md:grid-cols-4" style={{ maxWidth: 1080, margin: '0 auto' }}>
        {FIGURES.map(([n, label]) => (
          <div key={label}>
            <dt style={{ font: '500 32px/1 var(--font-display)', color: 'var(--ink)', letterSpacing: '-.02em' }}>{n}</dt>
            <dd className="mt-1.5" style={{ font: '400 14px/1.4 var(--font-ui)', color: 'var(--ink2)', margin: '6px 0 0' }}>
              {label}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

const FEATURE_ICONS: Record<string, React.ReactNode> = {
  today: <path d="M4 6h16v14H4zM4 10h16M9 3v4M15 3v4" />,
  ladder: <path d="M5 19h4v-4h4v-4h4V7h2" />,
  target: (
    <>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="3.5" />
    </>
  ),
  chart: <path d="M4 20V10M10 20V4M16 20v-7M21 20H3" />,
  offline: <path d="M7 3h10v18H7zM11 18h2" />,
  source: <path d="M6 3h9l3 3v15H6zM9 10h6M9 14h6" />,
};

const FEATURES = [
  ['today', 'Questions picked for you', 'Open the app and today’s set is ready: new structures mixed with the ones you are about to forget.'],
  ['ladder', 'Gets harder as you learn', 'From picking out the right picture to typing the name from memory, one structure at a time.'],
  ['target', 'Real 3D renders', 'Find muscles and landmarks on anatomical pictures you can turn, the way you would on a person.'],
  ['chart', 'See your weak spots', 'Mastery for every structure and area, and a weekly focus on what you keep getting wrong.'],
  ['offline', 'Phone or laptop, even offline', 'Twenty questions between gym sets or on the bus. Progress syncs when you are back online.'],
  ['source', 'Every fact sourced', 'Each answer links to the textbook or paper it came from, and corrections are published.'],
] as const;

function Features() {
  return (
    <div className="mt-8 grid gap-x-8 gap-y-7 sm:grid-cols-2 md:grid-cols-3">
      {FEATURES.map(([icon, title, body]) => (
        <div key={title}>
          <span
            className="grid place-items-center"
            style={{ width: 40, height: 40, borderRadius: 10, background: 'var(--accs)', color: 'var(--accd)' }}
            aria-hidden
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
              {FEATURE_ICONS[icon]}
            </svg>
          </span>
          <div className="mt-3" style={{ font: '600 16px/1.3 var(--font-ui)', color: 'var(--ink)' }}>{title}</div>
          <p className="mt-1" style={{ font: '400 14.5px/1.55 var(--font-ui)', color: 'var(--ink2)', margin: '4px 0 0' }}>{body}</p>
        </div>
      ))}
    </div>
  );
}

function FounderStrip() {
  return (
    <Section id="founder">
      <div className="grid items-center gap-6 md:grid-cols-[160px_minmax(0,1fr)] md:gap-10">
        <img
          src="/about/founder-head.webp"
          alt="Michael, the founder of LocusMSK, in his Salford sport rehabilitation shirt"
          width={160}
          height={160}
          loading="lazy"
          style={{ borderRadius: '50%', display: 'block' }}
        />
        <div>
          <Eyebrow>Why it exists</Eyebrow>
          <p className="mt-3" style={{ font: '500 clamp(20px, 2.6vw, 26px)/1.35 var(--font-display)', color: 'var(--ink)', margin: '12px 0 0', maxWidth: 680 }}>
            “I’m a sport rehab student. I built LocusMSK because the resources I found either cost too much or never tested me,
            and I wanted revision I could do between gym sets. I’m revising for the same exams as you, so I know what students
            actually need.”
          </p>
          <p className="mt-3" style={{ font: '400 14.5px/1.5 var(--font-ui)', color: 'var(--ink2)' }}>
            Michael, founder · Sport Rehabilitation, University of Salford ·{' '}
            <Link to={ABOUT_PATH} style={{ color: 'var(--accd)' }}>
              Read the story
            </Link>
          </p>
        </div>
      </div>
    </Section>
  );
}

export function MarketingHome() {
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  useTrackStep('landing-viewed');
  const codeOpen = codeOfferOpen();
  const questions = faqs(codeOpen);

  return (
    <div style={{ background: 'var(--pg)', minHeight: '100vh' }}>
      {codeOpen && (
        <div style={{ background: 'var(--accs)', borderBottom: '1px solid var(--line)' }}>
          <div
            className="mx-auto flex flex-wrap items-center justify-center gap-x-4 gap-y-2 px-4 py-2.5 text-center"
            style={{ maxWidth: 1080, font: '400 14.5px/1.45 var(--font-ui)', color: 'var(--ink)' }}
          >
            <span>
              Free full access to every region until <strong>{CODE_OFFER.untilLabel}</strong> with code
            </span>
            <CodeChip />
            <PrimaryLink to={CLAIM_HREF} small>Claim it</PrimaryLink>
          </div>
        </div>
      )}

      <SiteHeader />

      <section className="px-6 pb-12 pt-8 md:pb-16 md:pt-14">
        <div className="mx-auto grid items-center gap-10 md:grid-cols-[minmax(0,1.1fr)_minmax(0,.9fr)] md:gap-12" style={{ maxWidth: 1080 }}>
          <div>
            <Eyebrow>For sport rehab, sports therapy and physio students</Eyebrow>
            <h1
              className="mt-3"
              style={{
                fontFamily: 'var(--font-display)',
                fontWeight: 500,
                fontSize: 'clamp(36px, 6vw, 58px)',
                letterSpacing: '-.03em',
                lineHeight: 1.04,
                margin: 0,
                color: 'var(--ink)',
                maxWidth: 640,
              }}
            >
              MSK anatomy, ten minutes a day.
            </h1>
            <p className="mt-4" style={{ font: '400 17.5px/1.6 var(--font-ui)', color: 'var(--ink2)', maxWidth: 540 }}>
              Open the app and your questions are ready. They get harder as you learn, and the ones you are about to forget come
              back first. Muscles, bones, landmarks, joints and ligaments, with every fact sourced.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <PrimaryLink to={codeOpen ? CLAIM_HREF : '/onboarding'}>
                {codeOpen ? `Start free: everything open until ${CODE_OFFER.untilLabel}` : 'Start free'}
              </PrimaryLink>
            </div>
            <p className="mt-4" style={{ font: '400 13.5px/1.5 var(--font-ui)', color: 'var(--ink3)' }}>
              No card needed. Or{' '}
              <Link to="/try" style={{ color: 'var(--accd)' }}>try ten questions first</Link>, without signing up.
            </p>
            <InstallStrip variant="landing" className="mt-6" />
          </div>
          <PhonePreview />
        </div>
      </section>

      <Figures />

      <Section id="question-types">
        <Eyebrow>Every question type</Eyebrow>
        <Heading>Try them all, and see how they get harder.</Heading>
        <p className="mt-3" style={{ font: '400 16px/1.6 var(--font-ui)', color: 'var(--ink2)', maxWidth: 640 }}>
          One muscle, from the first time you meet it to knowing it cold. These are the app’s own pictures and marking.
        </p>
        <QuestionLadderDemo />
      </Section>

      <div style={{ borderTop: '1px solid var(--line)' }} />

      <Section id="features">
        <Eyebrow>What you get</Eyebrow>
        <Heading>Built for how you actually revise.</Heading>
        <Features />
      </Section>

      <div style={{ borderTop: '1px solid var(--line)' }} />

      <FounderStrip />

      <div style={{ borderTop: '1px solid var(--line)' }} />

      <Section id="instagram">
        <Eyebrow>On Instagram</Eyebrow>
        <Heading>Anatomy quizzes and massage tips.</Heading>
        <div className="mt-6">
          <InstagramStrip />
        </div>
      </Section>

      <div style={{ borderTop: '1px solid var(--line)' }} />

      <Section id="pricing">
        <div className="flex flex-wrap items-baseline justify-between gap-x-7 gap-y-3">
          <p style={{ font: '400 16px/1.6 var(--font-ui)', color: 'var(--ink2)', maxWidth: 640, margin: 0 }}>
            <strong style={{ color: 'var(--ink)', fontWeight: 600 }}>
              {codeOpen ? 'After the code ends,' : 'One area is free for good.'}
            </strong>{' '}
            {codeOpen ? 'the area you choose stays free for good. ' : ''}
            Every region costs {PRICING.monthly} a month or {PRICING.annual} a year, including VAT. Your progress stays
            either way.
          </p>
          <Link to="/pricing" style={{ font: '400 14.5px/1.4 var(--font-ui)', color: 'var(--accd)' }}>
            See prices
          </Link>
        </div>

        <div className="mt-8" style={{ maxWidth: 760 }}>
          {questions.map((faq, i) => (
            <div key={faq.q} style={{ borderTop: '1px solid var(--line)' }}>
              <button
                type="button"
                onClick={() => setOpenFaq(openFaq === i ? null : i)}
                aria-expanded={openFaq === i}
                className="flex w-full items-center justify-between gap-4 py-4 text-left"
                style={{ font: '500 15.5px/1.4 var(--font-ui)', color: 'var(--ink)' }}
              >
                <span>{faq.q}</span>
                <span aria-hidden style={{ color: 'var(--ink3)', font: '400 18px/1 var(--font-mono)' }}>
                  {openFaq === i ? '−' : '+'}
                </span>
              </button>
              {openFaq === i && (
                <p className="pb-4" style={{ font: '400 14.5px/1.65 var(--font-ui)', color: 'var(--ink2)', margin: 0, maxWidth: 640 }}>
                  {faq.a}
                </p>
              )}
            </div>
          ))}
          <div style={{ borderTop: '1px solid var(--line)' }} />
        </div>

        <p className="mt-6" style={{ font: '400 13.5px/1.6 var(--font-ui)', color: 'var(--ink3)' }}>
          Anything else, email{' '}
          <a href={`mailto:${CONTACT}`} style={{ color: 'var(--accd)' }}>
            {CONTACT}
          </a>{' '}
          and a person will answer.
        </p>
      </Section>

      <SiteFooter />
    </div>
  );
}
