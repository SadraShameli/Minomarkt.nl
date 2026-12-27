import {
    createWorkflow,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';

import { withOrderLock } from '~/lib/locks';

import { finishOpenChangeStep } from './complete-change.ts';
import { finishStoppedStep } from './finish-stopped.ts';

function finishFirst<Result>(
    orderId: string,
    moneyFirst: boolean,
    steps: () => Result,
): Result {
    return withOrderLock(orderId, () => {
        finishStoppedStep({ moneyFirst, orderId });
        finishOpenChangeStep({ orderId });
        return steps();
    });
}

export function withWholeOrder<Result>(
    orderId: string,
    steps: () => Result,
): Result {
    return finishFirst(orderId, false, steps);
}

export function withMoneyFirst<Result>(
    orderId: string,
    steps: () => Result,
): Result {
    return finishFirst(orderId, true, steps);
}

export const finishStoppedWork = createWorkflow(
    'finish-stopped-work',
    (input: WorkflowData<{ orderId: string }>) =>
        new WorkflowResponse(
            withWholeOrder(input.orderId, () => input.orderId),
        ),
);
