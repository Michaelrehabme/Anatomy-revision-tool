import { describe, expect, it, vi, beforeEach } from 'vitest';

/**
 * Firestore refuses any query whose limit is over 10,000. The admin Analytics
 * page asked for 20,000 in one query and every tab showed the refusal
 * (app review, 4 Dec 2026). A larger limit is now read in pages.
 */

const getDocs = vi.fn();
const fsLimit = vi.fn((n: number) => ({ limit: n }));
const startAfter = vi.fn((d: unknown) => ({ after: d }));

vi.mock('firebase/firestore', () => ({
  collection: vi.fn(() => ({})),
  doc: vi.fn(() => ({})),
  setDoc: vi.fn(async () => undefined),
  getDoc: vi.fn(async () => ({ exists: () => false, data: () => undefined })),
  getDocs: (...args: unknown[]) => getDocs(...args),
  query: vi.fn((_c: unknown, ...constraints: unknown[]) => ({ constraints })),
  orderBy: vi.fn(() => ({})),
  where: vi.fn(() => ({})),
  limit: (n: number) => fsLimit(n),
  startAfter: (d: unknown) => startAfter(d),
  runTransaction: vi.fn(),
}));

vi.mock('../firebase', () => ({ getDb: vi.fn(() => ({})), getFirebaseAuth: vi.fn(() => ({ currentUser: null })) }));
vi.mock('../../../educator/data/cohortRollups', () => ({ rollUpAttemptDetached: vi.fn(), syncStudentRollup: vi.fn() }));

const { createFirestoreRepository, FIRESTORE_MAX_LIMIT } = await import('../firestoreRepository');

const page = (n: number, from = 0) => ({
  docs: Array.from({ length: n }, (_, i) => ({ id: `a${from + i}`, data: () => ({ id: `a${from + i}` }) })),
});

beforeEach(() => {
  getDocs.mockReset();
  fsLimit.mockClear();
  startAfter.mockClear();
});

describe('listAttempts with a large limit', () => {
  it('never asks Firestore for more than 10,000 at once, and pages on from the last document', async () => {
    getDocs.mockResolvedValueOnce(page(FIRESTORE_MAX_LIMIT)).mockResolvedValueOnce(page(2500, FIRESTORE_MAX_LIMIT));
    const repo = await createFirestoreRepository();

    const rows = await repo.listAttempts({ limit: 20_000 });

    expect(rows).toHaveLength(12_500);
    expect(fsLimit.mock.calls.map((c) => c[0])).toEqual([10_000, 10_000]);
    expect(startAfter).toHaveBeenCalledTimes(1);
    expect(getDocs).toHaveBeenCalledTimes(2);
  });

  it('stops after one page when that page is not full', async () => {
    getDocs.mockResolvedValueOnce(page(40));
    const repo = await createFirestoreRepository();

    expect(await repo.listAttempts({ limit: 20_000 })).toHaveLength(40);
    expect(getDocs).toHaveBeenCalledTimes(1);
  });

  it('asks for exactly the limit when it is within one page', async () => {
    getDocs.mockResolvedValueOnce(page(5000));
    const repo = await createFirestoreRepository();

    await repo.listAttempts({ userId: 'u1', limit: 5000 });
    expect(fsLimit.mock.calls.map((c) => c[0])).toEqual([5000]);
  });
});
