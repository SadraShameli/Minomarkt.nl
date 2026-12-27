import {
    createWorkflow,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';

import { cancelOpenFulfillment } from '../refunds/cancel-open-fulfillment.ts';
import { freeChoiceStock, holdChoiceStock } from '../stock/choice-stock.ts';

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
