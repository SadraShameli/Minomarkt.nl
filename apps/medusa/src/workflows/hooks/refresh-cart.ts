import { StepResponse } from '@medusajs/framework/workflows-sdk';
import { refreshCartItemsWorkflow } from '@medusajs/medusa/core-flows';

import { applyAmounts, undoAmounts } from '~/workflows/cart/apply-amounts';

refreshCartItemsWorkflow.hooks.afterPromotionsApplied(
    async ({ cart_id }, { container }) =>
        new StepResponse(undefined, await applyAmounts(container, cart_id)),
    async (written, { container }) => {
        if (written) {
            await undoAmounts(container, written);
        }
    },
);
