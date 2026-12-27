import type { MedusaContainer } from '@medusajs/framework/types';

import { stoppedChange } from '../orders/stopped-change.ts';
import { stoppedCancel } from '../refunds/stopped-cancel.ts';
import type { SyncWork } from './sync-refunds.ts';

export interface StoppedWork {
    readonly find: (
        scope: MedusaContainer,
        settled: Date,
    ) => Promise<string[]>;
    readonly finish: (
        scope: MedusaContainer,
        orderId: string,
    ) => Promise<void>;
}

const STOPPED_WORK: readonly StoppedWork[] = [
    stoppedChange,
    stoppedCancel,
];

export async function planStoppedWork(
    scope: MedusaContainer,
    settled: Date,
): Promise<SyncWork[]> {
    const found = await Promise.all(
        STOPPED_WORK.map(async ({ find, finish }) => {
            const orderIds = await find(scope, settled);
            return orderIds.map((orderId) => () => finish(scope, orderId));
        }),
    );
    return found.flat();
}

export function finishBeforeAction(
    scope: MedusaContainer,
    orderId: string,
): Promise<void> {
    return stoppedChange.finish(scope, orderId);
}
