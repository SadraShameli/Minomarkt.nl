import type { MedusaContainer } from '@medusajs/framework/types';
import { expect, it } from 'vitest';

import { PICKUP_MODULE } from '~/modules/pickup/index';
import { finishLastMove } from '~/workflows/orders/follow-move';

it('has nothing to finish for an order that was never moved', async () => {
    const asked: string[] = [];
    const scope = {
        resolve: (name: string) => {
            asked.push(name);
            return { listPickupBookings: async () => [] };
        },
    } as unknown as MedusaContainer;
    await finishLastMove(scope, 'order_1');
    expect(asked).toEqual([PICKUP_MODULE]);
});
