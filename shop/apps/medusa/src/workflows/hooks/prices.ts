import type { MedusaContainer } from '@medusajs/framework/types';
import { StepResponse } from '@medusajs/framework/workflows-sdk';
import {
    createProductVariantsWorkflow,
    updateProductVariantsWorkflow,
} from '@medusajs/medusa/core-flows';

import {
    keepPrices,
    takeBackPrices,
} from '../catalogue/write-price-change.ts';
import type { WrittenPrices } from '../catalogue/write-price-change.ts';

interface ChangedVariants {
    readonly product_variants: readonly { readonly id: string }[];
}

interface HookContext {
    readonly container: MedusaContainer;
    readonly eventGroupId?: string;
}

async function writePrices(
    { product_variants }: ChangedVariants,
    { container, eventGroupId }: HookContext,
): Promise<StepResponse<null, WrittenPrices>> {
    const ids = product_variants.map(({ id }) => id);
    return new StepResponse(
        null,
        await keepPrices(container, ids, eventGroupId),
    );
}

async function undoPrices(
    written: WrittenPrices | undefined,
    { container }: HookContext,
): Promise<void> {
    if (written) {
        await takeBackPrices(container, written);
    }
}

updateProductVariantsWorkflow.hooks.productVariantsUpdated(
    writePrices,
    undoPrices,
);
createProductVariantsWorkflow.hooks.productVariantsCreated(
    writePrices,
    undoPrices,
);
