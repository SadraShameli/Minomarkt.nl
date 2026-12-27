import type { MedusaContainer } from '@medusajs/framework/types';
import {
    InventoryEvents,
    ProductCategoryWorkflowEvents,
    ProductTagWorkflowEvents,
    ProductWorkflowEvents,
} from '@medusajs/framework/utils';
import { z } from 'zod';

import { FinderJob, listen } from '~/lib/listen';
import {
    dishesLinkedTo,
    dishesWithStockLevel,
} from '~/workflows/catalogue/affected-dishes';
import { readSubjects, sendDishChanged } from '~/workflows/catalogue/subjects';

const Changed = z.object({ id: z.string() });

type FindProducts = (scope: MedusaContainer, id: string) => Promise<string[]>;

const CATEGORY_EVENTS: ReadonlySet<string> = new Set([
    ProductCategoryWorkflowEvents.CREATED,
    ProductCategoryWorkflowEvents.DELETED,
    ProductCategoryWorkflowEvents.UPDATED,
]);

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
    [...SOURCES.keys()],
    'catalogue/changed',
    async ({ content, event, scope }) => {
        const { id } = Changed.parse(content);
        const productIds = (await SOURCES.get(event)?.(scope, id)) ?? [];
        await sendDishChanged(
            scope,
            await readSubjects(scope, productIds, { withDeleted: true }),
            undefined,
            CATEGORY_EVENTS.has(event) ? [id] : [],
        );
    },
    { foundBy: FinderJob.OutsideCopies },
);

export default listener;

export const config = listener.config;
