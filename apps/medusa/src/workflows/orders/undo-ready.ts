import {
    createWorkflow,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';

import { cancelOpenFulfillment } from '~/workflows/refunds/cancel-open-fulfillment';
import {
    freeChoiceStock,
    holdChoiceStock,
} from '~/workflows/stock/choice-stock';

export const undoReady = createWorkflow(
    'undo-ready',
    (input: WorkflowData<{ orderId: string }>) => {
        freeChoiceStock({ orderId: input.orderId });
        holdChoiceStock(
            transform({ input }, (given) => ({
                allowBackorder: true,
                lines: null,
                orderId: given.input.orderId,
            })),
        );
        cancelOpenFulfillment(input.orderId);
        return new WorkflowResponse(input.orderId);
    },
);
