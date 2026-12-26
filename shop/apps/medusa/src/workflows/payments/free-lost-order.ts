import {
    createWorkflow,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { cancelOrderWorkflow } from '@medusajs/medusa/core-flows';

import { withOrderLock } from '../../lib/locks.ts';
import { freeDishStock } from '../stock/dish-stock.ts';

export const freeLostOrder = createWorkflow(
    'free-lost-order',
    (input: WorkflowData<{ orderId: string }>) => {
        withOrderLock(input.orderId, () => {
            freeDishStock({ orderId: input.orderId });
            cancelOrderWorkflow.runAsStep({
                input: { order_id: input.orderId },
            });
        });
        return new WorkflowResponse(input.orderId);
    },
);
