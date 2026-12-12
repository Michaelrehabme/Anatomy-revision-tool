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
 * nearys_sportrehab. LINKEDIN IS STILL A PLACEHOLDER: swap in the founder's
 * profile URL before this ships. A link to somebody else's account is worse
 * than no link.
 */
export const SOCIALS = [
  { name: 'Instagram', href: 'https://www.instagram.com/nearys_sportrehab/' },
  { name: 'TikTok', href: 'https://www.tiktok.com/@nearys_sportrehab' },
  { name: 'LinkedIn', href: 'https://www.linkedin.com/company/locusmsk/' },
] as const;

export type SocialName = (typeof SOCIALS)[number]['name'];
