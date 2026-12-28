import type { MedusaContainer } from '@medusajs/framework/types';
import { PointsState } from '@minomarkt/shared/values/order';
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

function serviceWith(methods: object): PointsService {
    return Object.assign(
        z
            .instanceof(PointsService)
            .parse(Object.create(PointsService.prototype)),
        methods,
    );
}

it('reads the points that count of many customers in one question', async () => {
    const entryOf = (customer_id: string, state: PointsState) => ({
        customer_id,
        state,
    });
    const held = entryOf('cus_1', PointsState.Held);
    const final = entryOf('cus_2', PointsState.Final);
    const listPointsEntries = vi.fn(async () => [
        held,
        final,
        entryOf('cus_2', PointsState.Void),
        entryOf('cus_3', PointsState.Pending),
    ]);
    const points = serviceWith({ listPointsEntries });
    expect(await points.readCounting(['cus_1', 'cus_2', 'cus_3'])).toEqual(
        new Map([
            ['cus_1', [held]],
            ['cus_2', [final]],
        ]),
    );
    expect(listPointsEntries).toHaveBeenCalledExactlyOnceWith({
        customer_id: ['cus_1', 'cus_2', 'cus_3'],
    });
});

it('takes back only the entries of its own booking, under the lock', async () => {
    const deletePointsEntries = vi.fn();
    const points = serviceWith({
        deletePointsEntries,
        listPointsEntries: async () => [
            { id: 'one', key: 'key_1' },
            { id: 'other', key: 'key_2' },
        ],
    });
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
