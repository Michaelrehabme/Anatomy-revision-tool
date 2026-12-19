/**
 * THE IMAGE CACHE HAS A VERSION, AND RE-RENDERS BUMP IT.
 *
 * Pictures are cached first, network second, for a month (vite.config.ts), and
 * a re-render REUSES THE FILENAME: the anterior cruciate ligament's anterior
 * plate is the same URL before and after it is redrawn. So a device that had
 * the old picture kept showing it for up to thirty days, and only for the
 * frames it happened to hold — which is why rotating a structure could walk
 * from a new render into an old one. Reported as "sometimes it reverts back to
 * the old images".
 *
 * The cache name carries this version, so a bump starts an empty cache and
 * every picture is fetched once more. Old caches are not orphaned: the app
 * deletes them on start, or a student would carry the dead copy about for as
 * long as the browser felt like keeping it.
 *
 * BUMP THIS whenever published renders change under existing filenames. It is
 * cheap — one re-download of what the student actually looks at — and the cost
 * of forgetting is a student revising from a picture that no longer matches
 * the answer.
 */
// 2026-11-13a: the 8 and 13 Nov re-renders were published without a bump, so
// devices showed the old extensor digitorum longus frames under its new
// tap areas ("the hitbox is completely off the foot", student report).
// 2026-11-28a: the hand and foot re-render replaces hundreds of muscle, joint
// and landmark pictures under the same file names.
// 2026-11-29a: the ankle-foot turntable is re-rendered with one leg under the
// same file names.
// 2026-12-04a: the spine turntable is re-rendered at twice the resolution under
// the same file names.
// 2026-12-04b: turntables for the one-picture landmarks, the axis on the
// cervical plate and the forefoot seen from above and below.
// 2026-12-14a: the five styloid pictures show the whole forearm under the same
// file names.
// 2026-12-16a: the shoulder joints in the current look, the extensor retinaculum
// reframed and flexor hallucis longus seen from below, under existing file names.
// 2026-12-19a: the MTP joint asked from above, below and its two sides, under
// names the 90 and 270 degree pictures already had.
export const ANATOMY_CACHE_VERSION = '2026-12-19a';

export const ANATOMY_CACHE_NAME = `locusmsk-anatomy-images-${ANATOMY_CACHE_VERSION}`;

const PREFIX = 'locusmsk-anatomy-images';

/**
 * Deletes anatomy image caches from earlier versions. Safe to call on every
 * start: it never touches the current cache, and does nothing where the Cache
 * API is missing (older browsers, or a private window that blocks storage).
 */
export async function purgeStaleAnatomyCaches(): Promise<string[]> {
  if (typeof caches === 'undefined') return [];
  try {
    const names = await caches.keys();
    const stale = names.filter((n) => n.startsWith(PREFIX) && n !== ANATOMY_CACHE_NAME);
    await Promise.all(stale.map((n) => caches.delete(n)));
    return stale;
  } catch {
    // Storage can be unavailable or blocked; a stale cache is not worth an error.
    return [];
  }
}
