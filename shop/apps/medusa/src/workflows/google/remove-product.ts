import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';

import { deleteProduct, openMerchant } from './merchant-center.ts';
import { readOfferId } from './read-products.ts';

export interface RemoveProductInput {
    readonly dishId: string;
}

const deleteStep = createStep(
    'delete-product',
    async ({ dishId }: RemoveProductInput, { container }) => {
        const merchant = await openMerchant(container);
        if (merchant === null) {
            return new StepResponse(false);
        }
        await deleteProduct(merchant, await readOfferId(container, dishId));
        return new StepResponse(true);
    },
);

export const removeProduct = createWorkflow(
    'remove-product',
    (input: WorkflowData<RemoveProductInput>) =>
        new WorkflowResponse(deleteStep(input)),
);
