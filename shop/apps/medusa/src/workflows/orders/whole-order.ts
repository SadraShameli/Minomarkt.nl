import {
    createWorkflow,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';

import { withOrderLock } from '../../lib/locks.ts';
import { finishOpenChangeStep } from './complete-change.ts';
import { finishStepBackStep } from './finish-step-back.ts';

export function withWholeOrder<Result>(
    orderId: string,
    steps: () => Result,
): Result {
    return withOrderLock(orderId, () => {
        finishStepBackStep({ orderId });
        finishOpenChangeStep({ orderId });
        return steps();
    });
}

export const finishStoppedWork = createWorkflow(
    'finish-stopped-work',
    (input: WorkflowData<{ orderId: string }>) =>
        new WorkflowResponse(
            withWholeOrder(input.orderId, () => input.orderId),
        ),
);
