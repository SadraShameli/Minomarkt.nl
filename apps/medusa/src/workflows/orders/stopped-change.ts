import type { MedusaContainer } from '@medusajs/framework/types';

import type { StoppedWork } from '../payments/sync-payments.ts';
import {
    findOrdersWithStoppedChange,
    readStoppedChanges,
} from './open-change.ts';
import { settleDifference } from './settle-difference.ts';
import { finishStoppedWork } from './whole-order.ts';

export async function finishStoppedChange(
    scope: MedusaContainer,
    orderId: string,
): Promise<void> {
    if ((await readStoppedChanges(scope, orderId)).length === 0) {
        return;
    }
    await finishStoppedWork(scope).run({ input: { orderId } });
    for (const { id } of await readStoppedChanges(scope, orderId)) {
        await settleDifference(scope, orderId, id);
    }
}

export const stoppedChange: StoppedWork = {
    find: findOrdersWithStoppedChange,
    finish: finishStoppedChange,
};
