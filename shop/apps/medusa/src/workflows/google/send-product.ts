import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';

import type { GoogleProduct } from './build-product.ts';
import {
    insertProduct,
    type InsertResult,
    openMerchant,
} from './merchant-center.ts';

export interface SendProductInput {
    readonly product: GoogleProduct;
    readonly readAt: string;
}

const insertStep = createStep(
    'insert-product',
    async (
        { product, readAt }: SendProductInput,
        { container },
    ): Promise<StepResponse<InsertResult | null>> => {
        const merchant = await openMerchant(container);
        return new StepResponse(
            merchant &&
                (await insertProduct(
                    container,
                    merchant,
                    product,
                    new Date(readAt),
                )),
        );
    },
);

export const sendProduct = createWorkflow(
    'send-product',
    (input: WorkflowData<SendProductInput>) =>
        new WorkflowResponse(insertStep(input)),
);
