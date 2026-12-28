import type * as Payload from 'payload';
import { beforeEach, expect, it, vi } from 'vitest';

import { POST } from '~/app/internal/clean-up/route';

const { getPayload, passOnPhoto } = vi.hoisted(() => ({
    getPayload: vi.fn(),
    passOnPhoto: vi.fn<(payload: unknown, id: number) => unknown>(),
}));

vi.mock('next/cache', () => ({ unstable_cache: vi.fn() }));
vi.mock('payload', async (load) => ({
    ...(await load<typeof Payload>()),
    getPayload,
}));
vi.mock('~/content/hooks/photo-changed', () => ({ passOnPhoto }));
vi.mock('~/content/lists/blocks', () => ({ blocks: [] }));
vi.mock('~/content/sign-in/is-owner', () => ({ isOwner: vi.fn() }));
vi.mock('~/environment', () => ({ environment: {} }));
vi.mock('~/payload.config', () => ({ default: {} }));
vi.mock('~/server/shop', () => ({ readMenu: vi.fn() }));

const find = vi.fn();
interface Removed {
    readonly collection: string;
    readonly where: { readonly and?: readonly unknown[] };
}

const remove = vi.fn<(asked: Removed) => unknown>();
const update = vi.fn();

beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2027-04-10T02:00:00Z') });
    find.mockReset().mockResolvedValue({ docs: [] });
    passOnPhoto.mockReset();
    remove.mockReset();
    update.mockReset().mockResolvedValue({ docs: [], errors: [] });
    getPayload.mockResolvedValue({ delete: remove, find, update });
    return () => {
        vi.useRealTimers();
    };
});

it('removes old jobs and gives the numbers', async () => {
    remove.mockResolvedValue({ docs: [{}, {}], errors: [] });
    const answer = await POST();
    await expect(answer.json()).resolves.toEqual({
        finishedJobs: 2,
        photosPassedOn: 0,
        photosWaiting: 0,
    });
    expect(remove.mock.calls[0]?.[0].where.and?.[1]).toEqual({
        updatedAt: { less_than: '2027-04-03T02:00:00.000Z' },
    });
});

it('lets a job start again that was cut off an hour ago', async () => {
    remove.mockResolvedValue({ docs: [], errors: [] });
    await POST();
    expect(update.mock.calls[0]?.[0]).toMatchObject({
        collection: 'payload-jobs',
        data: { processing: false },
        where: {
            and: expect.arrayContaining([
                { processing: { equals: true } },
                { updatedAt: { less_than: '2027-04-10T01:00:00.000Z' } },
            ]) as unknown,
        },
    });
});

it('fails loud when something stays', async () => {
    remove.mockResolvedValue({ docs: [], errors: [{ id: 1 }] });
    await expect(POST()).rejects.toThrow('still there');
});

it('passes on the photos that wait and counts the ones that stay', async () => {
    remove.mockResolvedValue({ docs: [], errors: [] });
    find.mockResolvedValue({ docs: [{ id: 1 }, { id: 2 }, { id: 3 }] });
    passOnPhoto
        .mockResolvedValueOnce(true)
        .mockResolvedValueOnce(false)
        .mockResolvedValueOnce(true);
    await expect((await POST()).json()).resolves.toMatchObject({
        photosPassedOn: 2,
        photosWaiting: 1,
    });
    expect(find.mock.calls[0]?.[0]).toMatchObject({
        collection: 'media',
        where: { waitsForShop: { equals: true } },
    });
    expect(passOnPhoto.mock.calls.map(([, id]) => id)).toEqual([1, 2, 3]);
});
