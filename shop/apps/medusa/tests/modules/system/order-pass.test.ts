import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    hashOrderPass,
    orderPassWorks,
    putOrderPassBack,
    readOrderPass,
    removeOrderPass,
    saveOrderPass,
    useOrderPass,
} from '../../../src/modules/system/order-pass.ts';

const NOW = new Date('2030-01-09T12:00:00.000Z');
const MINUTE_MS = 60_000;

let kept: Map<string, unknown>;
let lastWork: Promise<unknown>;

const caching = {
    clear: async ({ key }: { key: string }) => {
        kept.delete(key);
    },
    get: async ({ key }: { key: string }) => kept.get(key) ?? null,
    set: vi.fn(async ({ data, key }: { data: unknown; key: string }) => {
        kept.set(key, data);
    }),
};
const locking = {
    execute: (_: string, work: () => Promise<unknown>) => {
        const turn = lastWork.then(work);
        lastWork = turn.catch(() => undefined);
        return turn;
    },
};
const scope = {
    resolve: (name: string) => (name === Modules.CACHING ? caching : locking),
} as unknown as MedusaContainer;

function save(code: string) {
    return saveOrderPass(scope, {
        codeHash: hashOrderPass(code),
        staffId: 'staff_1',
    });
}

beforeEach(() => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
    kept = new Map();
    lastWork = Promise.resolve();
});

afterEach(() => {
    vi.useRealTimers();
});

describe('the pass for one test order', () => {
    it('works for 60 minutes and says until when', async () => {
        await save('first');
        expect(await readOrderPass(scope, 'first')).toEqual({
            until: '2030-01-09T13:00:00.000Z',
            works: true,
        });
        vi.setSystemTime(NOW.getTime() + 61 * MINUTE_MS);
        expect(await readOrderPass(scope, 'first')).toEqual({ works: false });
    });

    it('keeps only a hash of the code', async () => {
        await save('first');
        expect(JSON.stringify([...kept])).not.toContain('first');
    });

    it('ends with a newer one', async () => {
        await save('first');
        await save('second');
        expect(await orderPassWorks(scope, 'first')).toBe(false);
        expect(await orderPassWorks(scope, 'second')).toBe(true);
    });

    it('stays when it is only looked at', async () => {
        await save('first');
        await orderPassWorks(scope, 'first');
        expect(await orderPassWorks(scope, 'first')).toBe(true);
    });

    it('lets one of two orders at once win', async () => {
        await save('first');
        const answers = await Promise.all([
            useOrderPass(scope, 'first'),
            useOrderPass(scope, 'first'),
        ]);
        expect(answers).toEqual([
            expect.objectContaining({ staffId: 'staff_1' }),
            null,
        ]);
        expect(await orderPassWorks(scope, 'first')).toBe(false);
    });

    it('is not used up by another code', async () => {
        await save('first');
        expect(await useOrderPass(scope, 'other')).toBeNull();
        expect(await orderPassWorks(scope, 'first')).toBe(true);
    });

    it('works again until the same moment when it is put back', async () => {
        await save('first');
        const pass = await useOrderPass(scope, 'first');
        vi.setSystemTime(NOW.getTime() + 10 * MINUTE_MS);
        if (pass) {
            await putOrderPassBack(scope, pass);
        }
        expect(await readOrderPass(scope, 'first')).toEqual({
            until: '2030-01-09T13:00:00.000Z',
            works: true,
        });
    });

    it('is not put back over a newer one', async () => {
        await save('first');
        const pass = await useOrderPass(scope, 'first');
        await save('second');
        if (pass) {
            await putOrderPassBack(scope, pass);
        }
        expect(await orderPassWorks(scope, 'second')).toBe(true);
    });

    it('leaves a newer one alone when the older is taken back', async () => {
        await save('second');
        await removeOrderPass(scope, hashOrderPass('first'));
        expect(await orderPassWorks(scope, 'second')).toBe(true);
    });

    it('fails when nothing was kept', async () => {
        caching.set.mockResolvedValueOnce(undefined);
        await expect(save('first')).rejects.toThrow('not saved');
    });
});
