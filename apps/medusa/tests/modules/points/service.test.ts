import type { MedusaContainer } from '@medusajs/framework/types';
import { expect, it, vi } from 'vitest';
import { z } from 'zod';

import { PointsService } from '~/modules/points/service';

const { lockedTransaction } = vi.hoisted(() => ({
    lockedTransaction: vi.fn(
        (
            _scope: unknown,
            _lock: unknown,
            _repository: unknown,
            work: (context: object) => Promise<unknown>,
        ) => work({}),
    ),
}));

vi.mock('~/lib/locked-transaction', () => ({ lockedTransaction }));
vi.mock('~/lib/locks', () => ({
    SmallLock: { points: (customerId: string) => `points:${customerId}` },
}));

it('takes back only the entries of its own booking, under the lock', async () => {
    const deletePointsEntries = vi.fn();
    const points = Object.assign(
        z
            .instanceof(PointsService)
            .parse(Object.create(PointsService.prototype)),
        {
            deletePointsEntries,
            listPointsEntries: async () => [
                { id: 'one', key: 'key_1' },
                { id: 'other', key: 'key_2' },
            ],
        },
    );
    const scope = {} as MedusaContainer;
    await points.takeBack(scope, { customerId: 'cus_1', key: 'key_1' });
    expect(lockedTransaction).toHaveBeenCalledExactlyOnceWith(
        scope,
        'points:cus_1',
        undefined,
        expect.any(Function),
    );
    expect(deletePointsEntries).toHaveBeenCalledExactlyOnceWith(['one'], {});
});
