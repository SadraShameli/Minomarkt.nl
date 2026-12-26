import type { MedusaContainer } from '@medusajs/framework/types';
import {
    InventoryEvents,
    PriceListWorkflowEvents,
    ProductCategoryWorkflowEvents,
    ProductTagWorkflowEvents,
    ProductVariantWorkflowEvents,
    ProductWorkflowEvents,
} from '@medusajs/framework/utils';
import { z } from 'zod';

import { FinderJob, listen } from '../../lib/listen.ts';
import {
    dishesInPriceList,
    dishesLinkedTo,
    dishesWithPriceSets,
    dishesWithStockLevel,
    dishesWithVariants,
} from '../../workflows/catalogue/affected-dishes.ts';
import {
    readSubjects,
    sendDishChanged,
} from '../../workflows/catalogue/subjects.ts';

const Changed = z.object({
    id: z.string(),
    price_set_ids: z.array(z.string()).optional(),
});
type Changed = z.infer<typeof Changed>;

type FindProducts = (
    scope: MedusaContainer,
    changed: Changed,
) => Promise<string[]>;

const CATEGORY_EVENTS: readonly string[] = [
    ProductCategoryWorkflowEvents.CREATED,
    ProductCategoryWorkflowEvents.DELETED,
    ProductCategoryWorkflowEvents.UPDATED,
];

const ofProduct: FindProducts = async (_scope, { id }) => [id];

const ofVariant: FindProducts = (scope, { id }) =>
    dishesWithVariants(scope, [id]);

const ofStock: FindProducts = (scope, { id }) =>
    dishesWithStockLevel(scope, id);

const ofCategory: FindProducts = (scope, { id }) =>
    dishesLinkedTo(scope, 'product_category', id);

const ofTag: FindProducts = (scope, { id }) =>
    dishesLinkedTo(scope, 'product_tag', id);

const ofPriceList: FindProducts = (scope, { id, price_set_ids }) =>
    price_set_ids
        ? dishesWithPriceSets(scope, price_set_ids)
        : dishesInPriceList(scope, id);

const SOURCES = new Map<string, FindProducts>([
    [InventoryEvents.INVENTORY_LEVEL_CREATED, ofStock],
    [InventoryEvents.INVENTORY_LEVEL_DELETED, ofStock],
    [InventoryEvents.INVENTORY_LEVEL_UPDATED, ofStock],
    [PriceListWorkflowEvents.CREATED, ofPriceList],
    [PriceListWorkflowEvents.DELETED, ofPriceList],
    [PriceListWorkflowEvents.PRICES_ADDED, ofPriceList],
    [PriceListWorkflowEvents.PRICES_REMOVED, ofPriceList],
    [PriceListWorkflowEvents.PRICES_UPDATED, ofPriceList],
    [PriceListWorkflowEvents.UPDATED, ofPriceList],
    [ProductCategoryWorkflowEvents.CREATED, ofCategory],
    [ProductCategoryWorkflowEvents.DELETED, ofCategory],
    [ProductCategoryWorkflowEvents.UPDATED, ofCategory],
    [ProductTagWorkflowEvents.UPDATED, ofTag],
    [ProductVariantWorkflowEvents.CREATED, ofVariant],
    [ProductVariantWorkflowEvents.DELETED, ofVariant],
    [ProductVariantWorkflowEvents.UPDATED, ofVariant],
    [ProductWorkflowEvents.CREATED, ofProduct],
    [ProductWorkflowEvents.DELETED, ofProduct],
    [ProductWorkflowEvents.UPDATED, ofProduct],
]);

const listener = listen(
    [...SOURCES.keys()],
    'catalogue/changed',
    async ({ content, event, scope }) => {
        const changed = Changed.parse(content);
        const productIds = (await SOURCES.get(event)?.(scope, changed)) ?? [];
        await sendDishChanged(
            scope,
            await readSubjects(scope, productIds, { withDeleted: true }),
            undefined,
            CATEGORY_EVENTS.includes(event) ? [changed.id] : [],
        );
    },
    { foundBy: FinderJob.OutsideCopies },
);

export default listener;

export const config = listener.config;
