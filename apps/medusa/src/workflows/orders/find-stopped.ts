import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { OrderState } from '@minomarkt/shared/values/order';
import { z } from 'zod';

import type { StateChangeRow } from '~/modules/orders/history';

import { findHalfSteps, readChanges } from './finish-stopped';
import { findUnfollowed } from './follow-contact';
import { findOrdersWithUnfollowedMove } from './follow-move';
import { findOrdersWithOpenChange } from './open-change';

const FulfilledOrders = z.array(z.object({ order_id: z.string() }));

async function readFulfilled(
    scope: MedusaContainer,
    orderIds: string[],
): Promise<string[]> {
    if (orderIds.length === 0) {
        return [];
    }
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'order_fulfillment',
            fields: ['order_id'],
            filters: { order_id: orderIds },
        });
    return FulfilledOrders.parse(data).map((link) => link.order_id);
}

export async function findHalfOrders(
    scope: MedusaContainer,
    changes: readonly StateChangeRow[],
): Promise<string[]> {
    const all = new Set(changes.map((change) => change.order_id));
    const wereReady = new Set(
        changes
            .filter((change) => change.to_state === OrderState.Ready)
            .map((change) => change.order_id),
    );
    const fulfilled = await readFulfilled(scope, [
        ...all.difference(wereReady),
    ]);
    const possible = wereReady.union(new Set(fulfilled));
    const half = await findHalfSteps(
        scope,
        changes.filter((change) => possible.has(change.order_id)),
    );
    return [...half.keys()];
}

export async function findStopped(
    scope: MedusaContainer,
    orderIds: string[],
): Promise<string[]> {
    const found = await Promise.all([
        findHalfOrders(scope, await readChanges(scope, orderIds)),
        findOrdersWithUnfollowedMove(scope, orderIds),
        findUnfollowed(scope, orderIds),
        findOrdersWithOpenChange(scope, orderIds),
    ]);
    return found.flat();
}
