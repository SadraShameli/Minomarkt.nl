import { Modules } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { batchLinkProductsToCategoryWorkflow } from '@medusajs/medusa/core-flows';

import { withCatalogueLock } from '~/lib/locks';

import { requireChangeableProduct } from './product-guard.ts';
import {
    type CatalogueAct,
    CatalogueWork,
    logCatalogue,
    staffIdOf,
} from './staff-work.ts';
import { writeVersion } from './write-version.ts';

const MOST_IN_LOG = 200;

export interface SetCategoryDishesInput extends CatalogueAct {
    readonly add: readonly string[];
    readonly categoryId: string;
    readonly remove: readonly string[];
}

const planCategoryDishes = createStep(
    'plan-category-dishes',
    async (
        { add, categoryId, remove }: SetCategoryDishesInput,
        { container },
    ) => {
        const products = await container
            .resolve(Modules.PRODUCT)
            .listProducts(
                { id: [...new Set([...add, ...remove])] },
                { relations: ['categories'], select: ['id'], take: null },
            );
        const changed = products.flatMap(({ categories, id }) => {
            const others = (categories ?? []).filter(
                (category) => category.id !== categoryId,
            );
            const isIn = others.length !== (categories ?? []).length;
            const stays = !remove.includes(id);
            return isIn === stays ? [] : [{ id, isAdded: stays, others }];
        });
        for (const { id, isAdded, others } of changed) {
            await requireChangeableProduct(container, id, {
                categories: [
                    ...others.map((category) => ({ id: category.id })),
                    ...(isAdded ? [{ id: categoryId }] : []),
                ],
            });
        }
        const idsOf = (wanted: boolean): string[] =>
            changed
                .filter(({ isAdded }) => isAdded === wanted)
                .map(({ id }) => id);
        return new StepResponse({
            added: idsOf(true),
            productIds: changed.map(({ id }) => id),
            removed: idsOf(false),
        });
    },
);

export const setCategoryDishes = createWorkflow(
    'set-category-dishes',
    (input: SetCategoryDishesInput) =>
        withCatalogueLock(() => {
            const { added, productIds, removed } = planCategoryDishes(input);
            when(
                'category-dishes-changed',
                { productIds },
                (data) => data.productIds.length > 0,
            ).then(() => {
                batchLinkProductsToCategoryWorkflow.runAsStep({
                    input: {
                        add: added,
                        id: input.categoryId,
                        remove: removed,
                    },
                });
                writeVersion(
                    transform({ input, productIds }, (data) => ({
                        person: staffIdOf(data.input.actor),
                        productIds: data.productIds,
                    })),
                );
                logCatalogue(CatalogueWork.SetCategoryDishes, input, {
                    items: transform({ productIds }, (data) =>
                        data.productIds.slice(0, MOST_IN_LOG),
                    ),
                    subject: input.categoryId,
                });
            });
            return new WorkflowResponse(productIds);
        }),
);
