import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { makeOnce, scopedActionKey } from '~/lib/make-once';

vi.mock('@minomarkt/observability/logger', () => ({ captureError: vi.fn() }));

const KEY = 'invented-press';
const kept = new Map<string, unknown>();
const cache = {
    get: vi.fn(async ({ key }: { key: string }) => kept.get(key) ?? null),
    set: vi.fn(async ({ data, key }: { data: unknown; key: string }) => {
        kept.set(key, data);
    }),
};
const locking = {
    execute: (_key: string, work: () => Promise<unknown>) => work(),
};
const scope = {
    resolve: (name: string) => (name === Modules.LOCKING ? locking : cache),
} as unknown as MedusaContainer;

let made = 0;
const make = async () => {
    made += 1;
    return { productId: `prod_${made}` };
};

beforeEach(() => {
    made = 0;
    kept.clear();
});

describe('makeOnce', () => {
    it('keeps long keys distinct and repeatable after scoping', async () => {
        const key = 'x'.repeat(200);
        const first = scopedActionKey(`order-again:one:${key}`);
        const second = scopedActionKey(`order-again:two:${key}`);
        expect(scopedActionKey(KEY)).toBe(KEY);
        expect(await makeOnce(scope, first, make)).toEqual(
            await makeOnce(scope, first, make),
        );
        await makeOnce(scope, second, make);
        expect(made).toBe(2);
    });

    it('gives the first answer to the same press', async () => {
        const first = await makeOnce(scope, KEY, make);
        expect(await makeOnce(scope, KEY, make)).toEqual(first);
        expect(made).toBe(1);
    });

    it('makes again for another press, and without a key', async () => {
        await makeOnce(scope, KEY, make);
        await makeOnce(scope, 'another-press', make);
        await makeOnce(scope, undefined, make);
        expect(made).toBe(3);
    });

    it('keeps the answer as long as it is told', async () => {
        await makeOnce(scope, KEY, make, 10);
        expect(cache.set).toHaveBeenLastCalledWith(
            expect.objectContaining({ ttl: 10 }),
        );
    });

    it('keeps nothing of work that failed', async () => {
        const fail = () => Promise.reject(new Error('refused'));
        await expect(makeOnce(scope, KEY, fail)).rejects.toThrow('refused');
        await makeOnce(scope, KEY, make);
        expect(made).toBe(1);
    });

    it('still answers when the answer cannot be kept', async () => {
        cache.set.mockRejectedValueOnce(new Error('Redis is away'));
        expect(await makeOnce(scope, KEY, make)).toEqual({
            productId: 'prod_1',
        });
    });
});
