import { useEffect, useState } from 'react';
import { AREA_LABELS, type Area } from '../../anatomy-revision/types/region';
import type { UseEntitlement } from '../../anatomy-revision/hooks/useEntitlement';
import { Button } from '../../anatomy-revision/components/shared/Button';
import type { OfflineController, OfflineSnapshot } from './offlineController';

/**
 * "New pictures" on the home screen, for a downloaded area whose update is
 * waiting for the Update button (owner, 8 Dec 2026).
 *
 * An update too big to apply unasked (autoUpdate.ts) used to wait in the
 * Account screen, where nobody looks, while the old copies were served under
 * new hitboxes and correct taps were marked wrong. Online the service worker
 * now skips those copies (swPlugin.ts), so this is about the offline copy:
 * the student sees that it is out of date and can bring it up to date in
 * one press.
 *
 * Only areas the account may still study are offered; a lapsed area keeps
 * its row in Account. The controller is imported when this mounts, never in
 * the entry chunk, and never in the public demo.
 */
export function PicturesUpdateBanner({ access, className = '' }: { access: UseEntitlement; className?: string }) {
  const [controller, setController] = useState<OfflineController | null>(null);
  const [snapshot, setSnapshot] = useState<OfflineSnapshot | null>(null);

  useEffect(() => {
    if (import.meta.env.VITE_PUBLIC_DEMO === '1') return;
    let cancelled = false;
    let unsubscribe = () => {};
    void import('./offlineController')
      .then(async ({ offlineController }) => {
        const c = offlineController();
        await c.start();
        if (cancelled) return;
        setController(c);
        setSnapshot(c.getSnapshot());
        unsubscribe = c.subscribe(() => setSnapshot(c.getSnapshot()));
        if (c.hasDownloads()) await c.refreshIndex();
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  if (!controller || !snapshot || snapshot.support !== 'ready' || access.loading) return null;
  const stale = (Object.keys(snapshot.areas) as Area[]).filter(
    (area) => snapshot.areas[area].status === 'update-available' && access.canAccess(area),
  );
  const updating = (Object.keys(snapshot.areas) as Area[]).filter((area) => snapshot.areas[area].status === 'updating');
  if (!stale.length && !updating.length) return null;

  const names = (areas: Area[]) => areas.map((a) => AREA_LABELS[a]).join(', ');

  return (
    <div
      role="status"
      data-testid="pictures-update"
      className={`rounded-[3px] px-4 py-3.5 ${className}`}
      style={{ background: 'var(--sf)', border: '1.2px solid var(--line-strong)', borderLeft: '4px solid var(--acc)', maxWidth: 620 }}
    >
      <p style={{ font: '600 15px/1.4 var(--font-ui)', color: 'var(--ink)', margin: 0 }}>
        {stale.length ? 'New pictures to download' : 'Updating your pictures…'}
      </p>
      {stale.length > 0 && (
        <>
          <p style={{ font: '400 14px/1.55 var(--font-ui)', color: 'var(--ink2)', margin: '6px 0 0' }}>
            Some pictures in your downloaded {names(stale)} {stale.length > 1 ? 'areas have' : 'area has'} been
            redrawn. Update so the pictures match the questions when you&apos;re offline.
          </p>
          <div className="mt-3">
            <Button
              type="button"
              onClick={() => stale.forEach((area) => void controller.download(area))}
              className="px-4"
              style={{ minHeight: 44, fontSize: 14 }}
            >
              Update {names(stale)}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

export default PicturesUpdateBanner;
