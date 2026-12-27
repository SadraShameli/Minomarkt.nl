import {
    createWorkflow,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';

import {
    collectCash,
    type CollectCashInput,
} from '../payments/cash-payment.ts';

export const recordCash = createWorkflow(
    'record-cash',
    (input: WorkflowData<CollectCashInput>) =>
        new WorkflowResponse(collectCash(input)),
);
