import type { MedusaContainer } from '@medusajs/framework/types';
import { expect, it, vi } from 'vitest';

import { takePointsBack } from '../../../src/workflows/customers/take-points-back.ts';

const { underSmallLock } = vi.hoisted(() => ({
    underSmallLock: vi.fn(
        (_scope: unknown, _lock: unknown, work: () => Promise<void>) => work(),
    ),
}));

vi.mock('../../../src/lib/locks.ts', () => ({
    SmallLock: { points: (customerId: string) => `points:${customerId}` },
    underSmallLock,
}));

it('removes only the entries of its own booking, under the lock', async () => {
    const points = {
        deletePointsEntries: vi.fn(),
        listPointsEntries: vi.fn(async () => [{ id: 'one' }, { id: 'two' }]),
    };
    const scope = { resolve: () => points } as unknown as MedusaContainer;
    await takePointsBack(scope, { customerId: 'cus_1', key: 'key_1' });
    expect(underSmallLock).toHaveBeenCalledWith(
        scope,
        'points:cus_1',
        expect.any(Function),
    );
    expect(points.listPointsEntries).toHaveBeenCalledWith({ key: 'key_1' });
    expect(points.deletePointsEntries).toHaveBeenCalledWith(['one', 'two']);
});
