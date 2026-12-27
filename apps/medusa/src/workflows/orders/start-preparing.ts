import {
    createWorkflow,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import type { OrderStepInput } from '@minomarkt/shared/shapes/order';
import { OrderState } from '@minomarkt/shared/values/order';

import { takeStaffStep } from './staff-step.ts';

export const startPreparing = createWorkflow(
    'start-preparing',
    (input: WorkflowData<OrderStepInput>) =>
        new WorkflowResponse(
            takeStaffStep(input, OrderState.Preparing, () => undefined),
        ),
);
