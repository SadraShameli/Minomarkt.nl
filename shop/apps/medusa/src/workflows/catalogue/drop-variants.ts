import { Modules } from '@medusajs/framework/utils';
import type { WorkflowData } from '@medusajs/framework/workflows-sdk';
import {
    createStep,
    StepResponse,
    transform,
    when,
} from '@medusajs/framework/workflows-sdk';
import {
    deleteProductVariantsStep,
    deleteProductVariantsWorkflow,
    removeRemoteLinkStep,
} from '@medusajs/medusa/core-flows';

import { readVariantStock } from './variant-stock.ts';

const sortVariantsByHeld = createStep(
    'sort-variants-by-held',
    async (
        { variantIds }: { variantIds: readonly string[] },
        { container },
    ) => {
        const stock = await readVariantStock(container, variantIds);
        const hasHeld = (id: string): boolean =>
            (stock.get(id)?.held ?? 0) !== 0;
        return new StepResponse({
            free: variantIds.filter((id) => !hasHeld(id)),
            held: variantIds.filter(hasHeld),
        });
    },
);

export function dropVariants(
    input: WorkflowData<{ variantIds: readonly string[] }>,
): void {
    const sorted = sortVariantsByHeld(input);
    when('variants-free', { sorted }, (data) => data.sorted.free.length > 0).then(
        () => {
            deleteProductVariantsWorkflow.runAsStep({
                input: { ids: sorted.free },
            });
        },
    );
    when('variants-held', { sorted }, (data) => data.sorted.held.length > 0).then(
        () => {
            removeRemoteLinkStep(
                transform({ sorted }, (data) => ({
                    [Modules.PRODUCT]: {
                        product_variant_id: data.sorted.held,
                        variant_id: data.sorted.held,
                    },
                })),
            ).config({ name: 'unlink-held-variants' });
            deleteProductVariantsStep(sorted.held).config({
                name: 'delete-held-variants',
            });
        },
    );
}
