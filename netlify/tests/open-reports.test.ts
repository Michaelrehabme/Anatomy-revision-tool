import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * The open-reports endpoint: only the key opens it, and what it gives back
 * carries no reporter. NOT UNDER netlify/functions, deliberately: see
 * paddle-webhook.test.ts.
 */

const rows = vi.hoisted(() => [
  { id: 'a', data: { createdAt: '2026-11-22T09:49:00Z', structureId: 'cuboid', userId: 'student-1', reason: 'picture' } },
  { id: 'b', data: { createdAt: '2026-11-21T10:00:00Z', structureId: 'gluteus-minimus', userId: 'student-2', reason: 'should-count', resolvedAt: '2026-11-21T12:00:00Z' } },
]);

const updates = vi.hoisted(() => [] as { id: string; data: unknown }[]);

vi.mock('../functions/lib/firebaseAdmin', () => ({
  adminDb: () => ({
    collection: () => ({
      doc: (id: string) => {
        const row = rows.find((r) => r.id === id);
        return {
          get: async () => ({ exists: !!row, get: (field: string) => (row?.data as Record<string, unknown> | undefined)?.[field] }),
          update: async (data: unknown) => {
            updates.push({ id, data });
          },
        };
      },
      where: () => ({
        orderBy: () => ({
          get: async () => ({
            docs: rows.map((r) => ({ id: r.id, data: () => r.data, get: (field: string) => (r.data as Record<string, unknown>)[field] })),
          }),
        }),
      }),
    }),
  }),
}));

import handler, { keyMatches, MAX_RESOLVE } from '../functions/open-reports';

const KEY = 'k'.repeat(40);
const call = (key?: string) => handler(new Request('https://locusmsk.co.uk/.netlify/functions/open-reports', { headers: key ? { 'x-reports-key': key } : {} }));

const post = (body: unknown, key = KEY) =>
  handler(new Request('https://locusmsk.co.uk/.netlify/functions/open-reports', { method: 'POST', headers: { 'x-reports-key': key }, body: JSON.stringify(body) }));

afterEach(() => {
  delete process.env.OPEN_REPORTS_KEY;
  updates.length = 0;
});

describe('open-reports: marking reports dealt with', () => {
  it('needs the key', async () => {
    process.env.OPEN_REPORTS_KEY = KEY;
    expect((await post({ ids: ['a'] }, 'x'.repeat(40))).status).toBe(404);
    expect(updates).toEqual([]);
  });

  it('sets only resolvedAt, skips ones already resolved, reports unknown ids', async () => {
    process.env.OPEN_REPORTS_KEY = KEY;
    const response = await post({ ids: ['a', 'b', 'nope'] });
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.resolved).toEqual(['a', 'b']);
    expect(body.missing).toEqual(['nope']);
    expect(updates).toEqual([{ id: 'a', data: { resolvedAt: body.resolvedAt } }]);
  });

  it('refuses a bad body', async () => {
    process.env.OPEN_REPORTS_KEY = KEY;
    expect((await post({ ids: [] })).status).toBe(400);
    expect((await post({ ids: ['a/b'] })).status).toBe(400);
    expect((await post({ ids: Array.from({ length: MAX_RESOLVE + 1 }, (_, i) => `r${i}`) })).status).toBe(400);
    expect(updates).toEqual([]);
  });
});

describe('open-reports', () => {
  it('does not exist until the key is set', async () => {
    expect((await call(KEY)).status).toBe(404);
  });

  it('refuses a missing or wrong key', async () => {
    process.env.OPEN_REPORTS_KEY = KEY;
    expect((await call()).status).toBe(404);
    expect((await call('x'.repeat(40))).status).toBe(404);
  });

  it('refuses a key too short to be secret', () => {
    expect(keyMatches('short', 'short')).toBe(false);
  });

  it('gives the open reports, without who sent them', async () => {
    process.env.OPEN_REPORTS_KEY = KEY;
    const response = await call(KEY);
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.count).toBe(1);
    expect(body.reports[0]).toMatchObject({ id: 'a', structureId: 'cuboid' });
    expect(body.reports[0]).not.toHaveProperty('userId');
  });
});
