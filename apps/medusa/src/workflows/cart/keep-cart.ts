import {
    createWorkflow,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import type { KeepCartInput } from '@minomarkt/shared/shapes/cart';

import { changeCartOnce, changeOf } from './change-cart.ts';

export const keepCart = createWorkflow(
    'keep-cart',
    (input: WorkflowData<KeepCartInput>) => {
        const cartId = changeCartOnce(input, () =>
            transform({ input }, (data) =>
                changeOf(data.input.cartId, { answer: data.input.cartId }),
            ),
        );
        return new WorkflowResponse({ cartId });
    },
);
