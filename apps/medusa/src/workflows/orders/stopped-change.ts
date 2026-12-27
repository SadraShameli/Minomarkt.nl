import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createWorkflow,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';

import type { StoppedWork } from '../payments/stopped-work.ts';
import {
    findOrdersWithStoppedChange,
    readStoppedChanges,
} from './open-change.ts';
import { settleDifference } from './settle-difference.ts';
import { withWholeOrder } from './whole-order.ts';

const finishChange = createWorkflow(
    'finish-stopped-change',
    (input: WorkflowData<{ orderId: string }>) =>
        new WorkflowResponse(
            withWholeOrder(input.orderId, () => input.orderId),
        ),
);

export async function finishStoppedChange(
    scope: MedusaContainer,
    orderId: string,
): Promise<void> {
    if ((await readStoppedChanges(scope, orderId)).length === 0) {
        return;
    }
    await finishChange(scope).run({ input: { orderId } });
    for (const { id } of await readStoppedChanges(scope, orderId)) {
        await settleDifference(scope, orderId, id);
    }
}

export const stoppedChange: StoppedWork = {
    find: findOrdersWithStoppedChange,
    finish: finishStoppedChange,
};
