import type { MedusaContainer } from '@medusajs/framework/types';

import { stoppedChange } from '../orders/stopped-change.ts';
import { stoppedStepBack } from '../orders/stopped-step-back.ts';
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
    stoppedStepBack,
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

export async function finishBeforeAction(
    scope: MedusaContainer,
    orderId: string,
): Promise<void> {
    await stoppedChange.finish(scope, orderId);
    await stoppedStepBack.finish(scope, orderId);
}
