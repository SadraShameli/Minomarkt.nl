import type { MedusaContainer } from '@medusajs/framework/types';
import {
    InventoryEvents,
    ProductCategoryWorkflowEvents,
    ProductTagWorkflowEvents,
    ProductWorkflowEvents,
    TranslationWorkflowEvents,
} from '@medusajs/framework/utils';
import { z } from 'zod';

import { listen } from '~/lib/listen';
import {
    dishesLinkedTo,
    dishesWithStockLevel,
} from '~/workflows/catalogue/affected-dishes';
import { readSubjects, sendDishChanged } from '~/workflows/catalogue/subjects';
import { touchedByTranslation } from '~/workflows/catalogue/translated-dishes';

const Changed = z.object({ id: z.string() });

type FindProducts = (scope: MedusaContainer, id: string) => Promise<string[]>;

const CATEGORY_EVENTS: ReadonlySet<string> = new Set([
    ProductCategoryWorkflowEvents.CREATED,
    ProductCategoryWorkflowEvents.DELETED,
    ProductCategoryWorkflowEvents.UPDATED,
]);

const TRANSLATION_EVENTS: readonly string[] = [
    TranslationWorkflowEvents.CREATED,
    TranslationWorkflowEvents.DELETED,
    TranslationWorkflowEvents.UPDATED,
];

const ofProduct: FindProducts = async (_scope, id) => [id];

const ofCategory: FindProducts = (scope, id) =>
    dishesLinkedTo(scope, 'product_category', id);

const ofTag: FindProducts = (scope, id) =>
    dishesLinkedTo(scope, 'product_tag', id);

const SOURCES = new Map<string, FindProducts>([
    [InventoryEvents.INVENTORY_LEVEL_CREATED, dishesWithStockLevel],
    [InventoryEvents.INVENTORY_LEVEL_DELETED, dishesWithStockLevel],
    [InventoryEvents.INVENTORY_LEVEL_UPDATED, dishesWithStockLevel],
    [ProductCategoryWorkflowEvents.CREATED, ofCategory],
    [ProductCategoryWorkflowEvents.DELETED, ofCategory],
    [ProductCategoryWorkflowEvents.UPDATED, ofCategory],
    [ProductTagWorkflowEvents.UPDATED, ofTag],
    [ProductWorkflowEvents.DELETED, ofProduct],
    [ProductWorkflowEvents.UPDATED, ofProduct],
]);

const listener = listen(
    [...SOURCES.keys(), ...TRANSLATION_EVENTS],
    'catalogue/changed',
    async ({ content, event, scope }) => {
        const { id } = Changed.parse(content);
        const { categoryIds, productIds } = TRANSLATION_EVENTS.includes(event)
            ? await touchedByTranslation(scope, id)
            : {
                  categoryIds: CATEGORY_EVENTS.has(event) ? [id] : [],
                  productIds: (await SOURCES.get(event)?.(scope, id)) ?? [],
              };
        await sendDishChanged(
            scope,
            await readSubjects(scope, productIds, { withDeleted: true }),
            undefined,
            categoryIds,
        );
    },
);

export default listener;

export const config = listener.config;
