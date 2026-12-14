import { CLAIM_HREF, codeOfferOpen } from '../../billing/lib/codeOffer';

/**
 * The links every public page shares: the header, the footer, the About page.
 * One place, so the home page and the About page cannot disagree about where
 * "Sign up" goes or which accounts are ours.
 */

export const CONTACT = 'michael@rehabme.uk';

/** The account step is the first thing onboarding shows a visitor, so signing in starts there too. */
export const LOG_IN_HREF = '/onboarding';

/** While the access code is open, signing up claims it; afterwards it is the ordinary free account. */
export function signUpHref(now: number = Date.now()): string {
  return codeOfferOpen(now) ? CLAIM_HREF : '/onboarding';
}

export const ABOUT_PATH = '/about';

/**
 * The founder's own accounts (Rory, 12 Dec 2026): Instagram and TikTok are
 * nearys_sportrehab; LinkedIn is his personal profile.
 */
export const SOCIALS = [
  { name: 'Instagram', href: 'https://www.instagram.com/nearys_sportrehab/' },
  { name: 'TikTok', href: 'https://www.tiktok.com/@nearys_sportrehab' },
  { name: 'LinkedIn', href: 'https://www.linkedin.com/in/michael-neary-2459a2260/' },
] as const;

export type SocialName = (typeof SOCIALS)[number]['name'];

/**
 * The Instagram post shown on the home page, picked by hand (Rory, 12 Dec 2026).
 * Paste the post's link here to change it; empty shows the Follow button alone.
 */
export const INSTAGRAM_POST: string = 'https://www.instagram.com/p/Dg7o5nfiN8C/';
