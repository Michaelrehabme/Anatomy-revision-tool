import { AREAS, type Area } from '../../anatomy-revision/types/region';
import { areaStatus, type AreaStatus } from './areaStatus';
import {
  DownloadCancelled,
  DownloadIncomplete,
  NotEnoughSpace,
  downloadArea,
  type DownloadOptions,
} from './downloadArea';
import { autoUpdateDecision } from './autoUpdate';
import { prefetchFactsForDownload, type FactsPrefetch } from './areaFactsPrefetch';
import { diffManifest, formatBytes, parseOfflineIndex, type OfflineIndex } from './manifest';
import {
  heldBytes,
  migrateLegacyAreaCaches,
  OFFLINE_FILES_CACHE,
  readAllRecords,
  removeAreaCache,
  sweepUnreferenced,
  writeRecord,
  writeStaleDownloads,
  type AreaRecord,
} from './offlineCache';
import { staticOfflineSource, type OfflineSource } from './offlineSource';

/**
 * The one object that knows what is downloaded and what is downloading.
 *
 * OUTSIDE REACT ON PURPOSE. A download of the ankle and foot is sixty
 * megabytes and can take minutes; the Account screen that started it is
 * unmounted the moment the student goes back to revising, and the app mounts
 * a separate desktop and mobile tree besides. State held in a component would
 * lose the download on the first navigation. Held here, the download carries
 * on, and whichever screen is looking subscribes and sees it.
 *
 * It holds no truth of its own about what is on the device — that is the
 * record inside each cache (offlineCache.ts). This is the live part: which
 * downloads are running, how far along, what last went wrong, and the latest
 * index to compare against.
 */

export type OfflineSupport = 'checking' | 'ready' | 'unavailable';

export interface AreaView {
  area: Area;
  status: AreaStatus;
  /** The area's full size: from the index, or null before one has ever been seen. */
  totalBytes: number | null;
  /** Bytes held and verified. While downloading, this is the progress. */
  doneBytes: number;
  completedAt: string | null;
  /** Why the last download stopped, in words for the student. Null when it did not, or was cancelled. */
  error: string | null;
}

export interface OfflineSnapshot {
  support: OfflineSupport;
  areas: Record<Area, AreaView>;
  /** Everything the downloads hold, counting a file once per area that holds it — which is what it costs. */
  usedBytes: number;
  /** What the browser says is still available to this site, or null when it will not say. */
  freeBytes: number | null;
  /**
   * False when the worker running this page does not hand out downloads: it is
   * not in control yet, or it is the version from before downloads existed and
   * the new one is waiting. The files are safe; they show after a reload.
   */
  serving: boolean;
}

export interface ControllerDeps {
  source: OfflineSource;
  /** Null where the Cache API does not exist. */
  storage: CacheStorage | null;
  /** navigator.storage, where it exists. */
  storageManager?: Pick<StorageManager, 'estimate' | 'persist'> | null;
  /** Whether a service worker is there to serve what gets downloaded. */
  hasServiceWorker: () => Promise<boolean>;
  /** Whether a picture request is really answered from a download. Asked, not assumed: see workerServesDownloads. */
  servesDownloads?: () => Promise<boolean>;
  download?: (options: DownloadOptions) => Promise<AreaRecord>;
  /** Fetches and keeps the area's facts, where this build fetches facts at all (areaFactsPrefetch.ts). */
  prefetchFacts?: (area: Area) => Promise<FactsPrefetch>;
  /** Where the last index is remembered, so sizes still show with no network. */
  memo?: Pick<Storage, 'getItem' | 'setItem'> | null;
}

const INDEX_MEMO_KEY = 'locusmsk:offline:index';

/** The server said this account may not have this area's facts, so nothing was downloaded. */
export class FactsRefused extends Error {
  constructor() {
    super('This account cannot download this area.');
    this.name = 'FactsRefused';
  }
}

/** Shown beside an area whose pictures are saved and whose facts could not be fetched. */
export const FACTS_PENDING =
  'The pictures are saved, but this area’s facts could not be fetched. Open the app with a connection once to finish.';

/** What a failed download says. Short, and each one names what to do next. */
export function describeFailure(error: unknown): string | null {
  if (error instanceof DownloadCancelled) return null;
  if (error instanceof FactsRefused) return 'This area is not open on your account, so it was not downloaded.';
  if (error instanceof NotEnoughSpace) {
    const free = error.freeBytes === null ? '' : `, and ${formatBytes(error.freeBytes)} is free`;
    return `Not enough space. This needs ${formatBytes(error.neededBytes)}${free}.`;
  }
  if (error instanceof DownloadIncomplete) return 'The download stopped. Check your connection, then resume.';
  return 'The download could not start. Check your connection and try again.';
}

export class OfflineController {
  private support: OfflineSupport = 'checking';
  private serving = true;
  private records: Partial<Record<Area, AreaRecord>> = {};
  private index: OfflineIndex | null = null;
  /** True once an index has come from the network this session, rather than from the memo. */
  private indexIsFresh = false;
  private active = new Map<Area, AbortController>();
  /** The running downloads nobody pressed a button for. */
  private quiet = new Set<Area>();
  private autoApplying = false;
  private autoApplyAgain: Parameters<OfflineController['autoApplyUpdates']>[0] | null = null;
  private progress = new Map<Area, number>();
  private errors = new Map<Area, string>();
  private freeBytes: number | null = null;
  private listeners = new Set<() => void>();
  private snapshot: OfflineSnapshot;
  private started: Promise<void> | null = null;
  /** A sweep in progress, which a starting download waits for (sweepIfIdle). */
  private sweeping: Promise<void> | null = null;

  constructor(private readonly deps: ControllerDeps) {
    this.snapshot = this.build();
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = (): OfflineSnapshot => this.snapshot;

  /**
   * Finds out whether downloads can work here and what is already held. Safe
   * to call from every screen that mounts; it runs once.
   */
  start(): Promise<void> {
    this.started ??= (async () => {
      const { storage, memo } = this.deps;
      const supported = storage !== null && (await this.deps.hasServiceWorker().catch(() => false));
      if (!supported) {
        this.support = 'unavailable';
        this.emit();
        // Not remembered: asked again the next time a screen mounts. The first
        // answer is taken at app start, and a worker that was merely slow to
        // register must not leave the section saying "not available" until
        // the app is closed and reopened.
        this.started = null;
        return;
      }
      try {
        this.index = parseOfflineIndex(JSON.parse(memo?.getItem(INDEX_MEMO_KEY) ?? 'null'));
      } catch {
        this.index = null;
      }
      // Pictures an older version kept per area move to the shared cache, and
      // anything a stopped download or a removal left behind goes.
      await migrateLegacyAreaCaches(storage).catch(() => undefined);
      await this.sweepIfIdle(storage);
      this.records = await readAllRecords(storage);
      await this.measureSpace();
      this.support = 'ready';
      this.emit();
      this.serving = await (this.deps.servesDownloads?.() ?? Promise.resolve(true)).catch(() => false);
      this.emit();
    })();
    return this.started;
  }

  /**
   * Fetches the index: the areas' sizes, and the hashes that say whether a
   * download is out of date. Quietly does nothing when the network is not
   * there — the remembered index and the records are enough to draw the list.
   */
  async refreshIndex(): Promise<void> {
    await this.start();
    if (this.support !== 'ready') return;
    try {
      this.index = await this.deps.source.fetchIndex();
      this.indexIsFresh = true;
      try {
        this.deps.memo?.setItem(INDEX_MEMO_KEY, JSON.stringify(this.index));
      } catch {
        // A full or blocked localStorage only costs the sizes shown offline.
      }
      this.emit();
    } catch {
      // Offline, or the deploy has no manifests. Nothing to compare against.
    }
  }

  /** Whether anything is held at all — the start-up check uses it to skip a request nobody needs. */
  hasDownloads(): boolean {
    return Object.keys(this.records).length > 0;
  }

  /**
   * Brings stale downloads up to date without being asked, where that is
   * cheap and allowed (autoUpdate.ts has the rule and the reasons). Called
   * once the entitlement has settled, and again if it changes; an area
   * already current, or already downloading, is passed over, so repeating it
   * costs one small request.
   *
   * FILES AN AREA NO LONGER INCLUDES ARE DELETED WHATEVER THE DECISION. A
   * retired plate is never shown again, so holding it is storage spent on
   * nothing — and deleting needs no download, no data and no entitlement.
   *
   * A quiet update that fails says nothing. The area is left as "Update
   * available" with its button, which is exactly where it would have been had
   * this never run; an error message about something the student did not ask
   * for would only read as the app breaking.
   */
  async autoApplyUpdates(facts: { canAccess: (area: Area) => boolean; saveData: boolean; online: boolean }): Promise<void> {
    await this.start();
    const { storage } = this.deps;
    if (this.support !== 'ready' || !storage || !this.hasDownloads() || !facts.online) return;
    // One pass at a time: the entitlement settling twice in quick succession
    // must not start two diffs over the same record.
    // The later call is not dropped, though — it carries the newer
    // entitlement, and runs when this pass is done.
    if (this.autoApplying) {
      this.autoApplyAgain = facts;
      return;
    }
    this.autoApplying = true;
    // Held copies left out of date by an update that waits for the button.
    const stale: string[] = [];
    let staleKnown = true;
    try {
      if (!this.indexIsFresh) await this.refreshIndex();
      for (const area of AREAS) {
        if (this.snapshot.areas[area].status !== 'update-available') continue;
        const record = this.records[area];
        if (!record) continue;
        let diff;
        try {
          diff = diffManifest(await this.deps.source.fetchManifest(area), record.files);
        } catch {
          // Not knowing which copies are stale, keep the last list.
          staleKnown = false;
          continue;
        }
        const decision = autoUpdateDecision({
          online: facts.online,
          entitled: facts.canAccess(area),
          saveData: facts.saveData,
          fetchBytes: diff.fetchBytes,
        });
        if (decision === 'apply') await this.download(area, { quiet: true });
        else {
          for (const file of diff.toFetch) if (record.files[file.url]) stale.push(file.url);
          if (diff.toDelete.length > 0) await this.prune(storage, record, diff.toDelete);
        }
      }
      if (staleKnown) await writeStaleDownloads(storage, stale).catch(() => undefined);
    } finally {
      this.autoApplying = false;
    }
    const again = this.autoApplyAgain;
    this.autoApplyAgain = null;
    if (again) await this.autoApplyUpdates(again);
  }

  /** Deletes retired files from an area that is otherwise being left as it is. */
  private async prune(storage: CacheStorage, record: AreaRecord, urls: readonly string[]): Promise<void> {
    try {
      const cache = await storage.open(OFFLINE_FILES_CACHE);
      const files = { ...record.files };
      const sizes = { ...record.sizes };
      let bytes = record.bytes;
      for (const url of urls) {
        // An older record does not keep sizes; then the copy itself knows its own.
        const size = sizes[url] ?? (await (await cache.match(url))?.arrayBuffer())?.byteLength ?? 0;
        bytes -= size;
        delete files[url];
        delete sizes[url];
      }
      // Off the record only; the sweep deletes what no other area lists.
      await writeRecord(storage, { ...record, files, ...(record.sizes ? { sizes } : {}), bytes: Math.max(0, bytes) });
      await this.sweepIfIdle(storage);
      this.records = await readAllRecords(storage);
      this.emit();
    } catch {
      // Left for the next start, or for the update itself, to clear.
    }
  }

  /**
   * Starts, resumes or updates an area. A second call while one is running is
   * ignored. `quiet` is the unasked update: no progress bar, no error text.
   */
  async download(area: Area, { quiet = false }: { quiet?: boolean } = {}): Promise<void> {
    await this.start();
    const { storage, storageManager } = this.deps;
    if (this.support !== 'ready' || !storage || this.active.has(area)) return;

    const abort = new AbortController();
    this.active.set(area, abort);
    if (quiet) this.quiet.add(area);
    this.errors.delete(area);
    this.progress.set(area, this.records[area]?.bytes ?? 0);
    this.emit();

    // Asks the browser not to evict this site's storage under pressure. It is
    // a request: Chrome grants it to an installed or much-used site, Safari
    // decides for itself. Not awaited — a browser that shows a prompt must not
    // hold the download up — and not acted on, since nothing can be done
    // about a refusal except the Home Screen advice the screen already gives.
    void storageManager?.persist?.().catch(() => false);

    let lastEmit = 0;
    // Set when the pictures arrive but the facts did not: said after, not instead.
    let factsPending = false;
    try {
      // THE FACTS FIRST, and before a byte of picture: they are small, they are
      // what the server can refuse, and an area downloaded without them is
      // pictures with nothing to ask. A refusal ends the download here. No
      // answer does not — the pictures are still worth having, and the facts
      // arrive when the app is next opened online.
      const facts = await (this.deps.prefetchFacts ?? prefetchFactsForDownload)(area);
      if (facts === 'refused') throw new FactsRefused();
      factsPending = facts === 'unavailable';
      // A sweep that began before this download must finish first, or it could
      // delete a file this download stores before recording it.
      await this.sweeping;
      await (this.deps.download ?? downloadArea)({
        area,
        source: this.deps.source,
        storage,
        signal: abort.signal,
        freeBytes: () => this.measureSpace(),
        onProgress: ({ doneBytes }) => {
          this.progress.set(area, doneBytes);
          // A thousand small files finish in bursts; redrawing on each would
          // re-render the whole list several hundred times a second.
          const t = Date.now();
          if (t - lastEmit > 200) {
            lastEmit = t;
            this.emit();
          }
        },
      });
      if (factsPending && !quiet) this.errors.set(area, FACTS_PENDING);
    } catch (error) {
      const message = describeFailure(error);
      if (message && !quiet) this.errors.set(area, message);
    } finally {
      this.active.delete(area);
      this.quiet.delete(area);
      this.progress.delete(area);
      // An update may have retired files, and a cancelled one left some unrecorded.
      await this.sweepIfIdle(storage);
      // The record on the device is the truth about what arrived, whichever
      // way the download ended.
      this.records = await readAllRecords(storage);
      await this.measureSpace();
      this.emit();
    }
  }

  cancel(area: Area): void {
    this.active.get(area)?.abort();
  }

  /** Deletes an area's pictures. A download in flight is stopped first. */
  async remove(area: Area): Promise<void> {
    const { storage } = this.deps;
    if (!storage) return;
    this.cancel(area);
    // Wait for the cancelled download to finish writing its record, or it
    // would recreate the cache just after it was deleted.
    while (this.active.has(area)) await new Promise((resolve) => setTimeout(resolve, 20));
    await removeAreaCache(storage, area);
    await this.sweepIfIdle(storage);
    this.errors.delete(area);
    this.records = await readAllRecords(storage);
    await this.measureSpace();
    this.emit();
  }

  /**
   * Deletes the pictures no record lists, when no download is running
   * (sweepUnreferenced says why only then). A download that starts meanwhile
   * waits for it. Skipped while busy, the next idle moment does it instead.
   */
  private sweepIfIdle(storage: CacheStorage): Promise<void> {
    if (this.active.size > 0) return Promise.resolve();
    this.sweeping ??= sweepUnreferenced(storage)
      .catch(() => undefined)
      .finally(() => {
        this.sweeping = null;
      });
    return this.sweeping;
  }

  private async measureSpace(): Promise<number | null> {
    try {
      const estimate = await this.deps.storageManager?.estimate?.();
      this.freeBytes =
        estimate && typeof estimate.quota === 'number' && typeof estimate.usage === 'number'
          ? Math.max(0, estimate.quota - estimate.usage)
          : null;
    } catch {
      this.freeBytes = null;
    }
    return this.freeBytes;
  }

  private build(): OfflineSnapshot {
    const areas = {} as Record<Area, AreaView>;
    // Files several areas share are stored once, so counted once.
    let usedBytes = heldBytes(
      AREAS.filter((area) => !this.active.has(area)).flatMap((area) => this.records[area] ?? []),
    );
    for (const area of AREAS) {
      const record = this.records[area] ?? null;
      const downloading = this.active.has(area);
      if (downloading) usedBytes += this.progress.get(area) ?? 0;
      areas[area] = {
        area,
        status: areaStatus({
          record,
          // A remembered index is good for sizes and useless for freshness: it
          // can only ever say what was current the last time it was online.
          latestHash: this.indexIsFresh ? (this.index?.areas[area].hash ?? null) : null,
          downloading,
          quiet: this.quiet.has(area),
        }),
        totalBytes: this.index?.areas[area].bytes ?? null,
        doneBytes: downloading ? (this.progress.get(area) ?? 0) : (record?.bytes ?? 0),
        completedAt: record?.completedAt ?? null,
        error: this.errors.get(area) ?? null,
      };
    }
    return { support: this.support, areas, usedBytes, freeBytes: this.freeBytes, serving: this.serving };
  }

  private emit(): void {
    this.snapshot = this.build();
    for (const listener of this.listeners) listener();
  }
}

/**
 * Whether there is a service worker to serve a download. Without one the
 * files would sit in Cache Storage and never be used: the dev server and the
 * public demo build have none, nor does a browser with workers switched off.
 */
async function serviceWorkerRegistered(): Promise<boolean> {
  if (import.meta.env.VITE_PUBLIC_DEMO === '1') return false;
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return false;
  if (typeof crypto === 'undefined' || !crypto.subtle) return false;
  if ((await navigator.serviceWorker.getRegistration()) !== undefined) return true;
  // ON A FIRST VISIT THE WORKER IS NOT REGISTERED YET. Registration waits for
  // the window's load event, and this is asked at app start, before it — so a
  // plain getRegistration() said "no worker" on every first visit to a new
  // address and the section read "not available in this browser" on an
  // iPhone that supports all of it. `ready` settles once a worker is active;
  // it never settles where there will be none, hence the limit.
  return Promise.race([
    navigator.serviceWorker.ready.then(() => true),
    new Promise<boolean>((resolve) => setTimeout(() => resolve(false), SERVICE_WORKER_WAIT_MS)),
  ]);
}

/** How long to wait for a first service worker to become active before saying there is none. */
const SERVICE_WORKER_WAIT_MS = 10_000;

const PROBE_CACHE = 'locusmsk-offline-probe';
const PROBE_URL = '/anatomy/__offline-probe__';

/**
 * Asks the worker for a picture only a download could supply.
 *
 * "A worker is registered" is not "downloads are served". Two cases look
 * identical from the page and both leave broken images offline: a worker that
 * is active but not yet in control of this page, and the previous version of
 * the worker — still in control until the student accepts the Reload prompt —
 * which has never heard of downloads. So a marker goes into a cache with the
 * downloads' prefix and is fetched back through the ordinary picture route.
 * Only a worker that looks in the downloads returns it; anything else answers
 * with the network's page or fails.
 */
async function workerServesDownloads(): Promise<boolean> {
  if (typeof caches === 'undefined' || !('serviceWorker' in navigator)) return false;
  if (!navigator.serviceWorker.controller) {
    // A first worker claims the page a moment after it activates.
    await Promise.race([
      new Promise<void>((resolve) =>
        navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true }),
      ),
      new Promise<void>((resolve) => setTimeout(resolve, 4_000)),
    ]);
    if (!navigator.serviceWorker.controller) return false;
  }
  const marker = `probe-${Date.now()}`;
  try {
    const cache = await caches.open(PROBE_CACHE);
    await cache.put(PROBE_URL, new Response(marker, { headers: { 'Content-Type': 'text/plain' } }));
    const response = await fetch(PROBE_URL);
    return (await response.text()) === marker;
  } catch {
    return false;
  } finally {
    await caches.delete(PROBE_CACHE).catch(() => false);
  }
}

function safeLocalStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

let shared: OfflineController | null = null;

/** The app's one controller. Created on first use so importing this module costs nothing. */
export function offlineController(): OfflineController {
  shared ??= new OfflineController({
    source: staticOfflineSource,
    storage: typeof caches === 'undefined' ? null : caches,
    storageManager: typeof navigator !== 'undefined' && navigator.storage ? navigator.storage : null,
    hasServiceWorker: serviceWorkerRegistered,
    servesDownloads: workerServesDownloads,
    memo: safeLocalStorage(),
  });
  return shared;
}

/**
 * Run once when the app starts: if anything is downloaded and there is a
 * network, find out whether it is out of date, so the Account screen can say
 * "Update available" the moment it is opened rather than after a spinner.
 *
 * It only MARKS. Nothing is fetched beyond the index — a few hundred bytes —
 * because at this moment nobody knows yet whether the account may still have
 * the area: the entitlement is read after sign-in settles. Applying the small
 * updates is useOfflineAutoUpdate's job, once it does.
 */
export async function checkOfflineUpdatesOnStart(): Promise<void> {
  const controller = offlineController();
  await controller.start();
  if (!controller.hasDownloads()) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  await controller.refreshIndex();
}
