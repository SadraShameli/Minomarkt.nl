import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { StepResponse } from '@medusajs/framework/workflows-sdk';
import { createProductCategoriesWorkflow } from '@medusajs/medusa/core-flows';

interface CreatedCategories {
    readonly categories: readonly { readonly id: string }[];
}

createProductCategoriesWorkflow.hooks.categoriesCreated(
    async (
        { categories }: CreatedCategories,
        { container }: { readonly container: MedusaContainer },
    ) => {
        const products = container.resolve(Modules.PRODUCT);
        const created = await products.listProductCategories(
            { id: categories.map(({ id }) => id) },
            { select: ['id', 'parent_category_id', 'rank'], take: null },
        );
        for (const { id, parent_category_id: parentId, rank } of created) {
            if (!parentId || rank !== 0) {
                continue;
            }
            const siblings = await products.listProductCategories(
                { parent_category_id: parentId },
                { select: ['id'], take: null },
            );
            if (siblings.length > 1) {
                await products.updateProductCategories(id, {
                    rank: siblings.length - 1,
                });
            }
        }
        return new StepResponse(null);
    },
);
