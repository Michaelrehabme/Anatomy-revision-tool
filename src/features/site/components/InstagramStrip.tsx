import { useEffect, useState } from 'react';
import { INSTAGRAM_POST, SOCIALS } from '../data/siteLinks';

declare global {
  interface Window {
    instgrm?: { Embeds: { process: () => void } };
  }
}

const EMBED_SCRIPT = 'https://www.instagram.com/embed.js';
const PROFILE = SOCIALS.find((s) => s.name === 'Instagram')!.href;
const HANDLE = '@' + PROFILE.replace(/\/$/, '').split('/').pop();

/**
 * One Instagram post, chosen by hand (Rory, 12 Dec 2026: "pick a post, I embed
 * it"), plus a Follow button. Nothing of Instagram's loads until the visitor taps
 * "Show the post", because Instagram's embed sets its own cookies and the site
 * has no cookie banner (same rule as the Paddle checkout in the privacy policy).
 */
export function InstagramStrip() {
  const [near, setNear] = useState(false);

  useEffect(() => {
    if (!near) return;
    if (window.instgrm) {
      window.instgrm.Embeds.process();
      return;
    }
    const s = document.createElement('script');
    s.src = EMBED_SCRIPT;
    s.async = true;
    document.body.appendChild(s);
  }, [near]);

  return (
    <div className="grid items-center gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,400px)] md:gap-12">
      <div>
        <p style={{ font: '400 16px/1.6 var(--font-ui)', color: 'var(--ink2)', maxWidth: 520, margin: 0 }}>
          Follow along for anatomy quizzes, sports massage tips and what’s new in the app.
        </p>
        <a
          href={PROFILE}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-6 inline-flex items-center gap-2.5"
          style={{
            font: '500 15px/1 var(--font-ui)',
            padding: '13px 18px',
            background: 'var(--acc-fill)',
            color: 'var(--onacc)',
            textDecoration: 'none',
            borderRadius: 3,
          }}
        >
          <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden>
            <rect x="3" y="3" width="18" height="18" rx="5" />
            <circle cx="12" cy="12" r="4.2" />
            <circle cx="17.4" cy="6.6" r="1" fill="currentColor" stroke="none" />
          </svg>
          Follow {HANDLE}
        </a>
      </div>
      {INSTAGRAM_POST && (
        <div style={{ minHeight: 480 }}>
          {near ? (
            <blockquote
              className="instagram-media"
              data-instgrm-permalink={INSTAGRAM_POST}
              data-instgrm-version="14"
              style={{ margin: 0, width: '100%', minWidth: 280, maxWidth: 400, background: '#fff', border: 0, borderRadius: 6 }}
            >
              <a href={INSTAGRAM_POST} target="_blank" rel="noopener noreferrer">
                See this post on Instagram
              </a>
            </blockquote>
          ) : (
            <div
              className="flex flex-col items-center justify-center gap-4 text-center"
              style={{ minHeight: 480, maxWidth: 400, border: '1px dashed var(--line)', borderRadius: 6, padding: 24 }}
            >
              <p style={{ font: '400 15px/1.6 var(--font-ui)', color: 'var(--ink2)', margin: 0 }}>
                A recent post, from Instagram.
              </p>
              <button
                type="button"
                onClick={() => setNear(true)}
                style={{
                  font: '500 15px/1 var(--font-ui)',
                  padding: '13px 18px',
                  background: 'transparent',
                  color: 'var(--ink)',
                  border: '1px solid var(--line)',
                  borderRadius: 3,
                  cursor: 'pointer',
                }}
              >
                Show the post
              </button>
              <p style={{ font: '400 12px/1.5 var(--font-ui)', color: 'var(--ink3, var(--ink2))', margin: 0 }}>
                This loads Instagram, which may set its own cookies.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
