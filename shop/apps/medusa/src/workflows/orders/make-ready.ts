import {
    createWorkflow,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import type { OrderStepInput } from '@minomarkt/shared/shapes/order';
import { OrderState } from '@minomarkt/shared/values/order';

import { completeReady } from './complete-ready.ts';
import { takeStaffStep } from './staff-step.ts';

export const makeReady = createWorkflow(
    'make-ready',
    (input: WorkflowData<OrderStepInput>) =>
        new WorkflowResponse(
            takeStaffStep(input, OrderState.Ready, (orderId) => {
                completeReady.runAsStep({ input: { orderId } });
            }),
        ),
);
