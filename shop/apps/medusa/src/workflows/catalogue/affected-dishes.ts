import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    Modules,
} from '@medusajs/framework/utils';
import { z } from 'zod';

import { CHOICES_MODULE } from '../../modules/choices/index.ts';
import type { ChoicesService } from '../../modules/choices/service.ts';

const WITH_DELETED = { take: null, withDeleted: true } as const;

const LinkedVariants = z.array(z.object({ variant_id: z.string() }));

const WithProducts = z.array(
    z.object({
        products: z.array(z.object({ id: z.string() }).nullable()).nullish(),
    }),
);

export async function dishesWithGroups(
    scope: MedusaContainer,
    groupIds: readonly string[],
): Promise<string[]> {
    if (groupIds.length === 0) {
        return [];
    }
    const rows = await scope
        .resolve<ChoicesService>(CHOICES_MODULE)
        .listDishChoiceGroups({ group_id: [...groupIds] });
    return [...new Set(rows.map(({ product_id }) => product_id))];
}

export async function dishesWithVariants(
    scope: MedusaContainer,
    variantIds: readonly string[],
): Promise<string[]> {
    if (variantIds.length === 0) {
        return [];
    }
    const [variants, choices] = await Promise.all([
        scope
            .resolve(Modules.PRODUCT)
            .listProductVariants({ id: [...variantIds] }, WITH_DELETED),
        scope
            .resolve<ChoicesService>(CHOICES_MODULE)
            .listChoices({ variant_id: [...variantIds] }),
    ]);
    const ofGroups = await dishesWithGroups(
        scope,
        choices.map(({ group_id }) => group_id),
    );
    return [
        ...new Set([
            ...variants.flatMap(({ product_id }) => product_id ?? []),
            ...ofGroups,
        ]),
    ];
}

export async function dishesWithPriceSets(
    scope: MedusaContainer,
    priceSetIds: readonly string[],
): Promise<string[]> {
    if (priceSetIds.length === 0) {
        return [];
    }
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'product_variant_price_set',
            fields: ['variant_id'],
            filters: { price_set_id: [...priceSetIds] },
        });
    return dishesWithVariants(
        scope,
        LinkedVariants.parse(data).map(({ variant_id }) => variant_id),
    );
}

export async function dishesInPriceList(
    scope: MedusaContainer,
    priceListId: string,
): Promise<string[]> {
    const prices = await scope
        .resolve(Modules.PRICING)
        .listPrices(
            { price_list_id: [priceListId] },
            { ...WITH_DELETED, select: ['price_set_id'] },
        );
    return dishesWithPriceSets(
        scope,
        prices.flatMap(({ price_set_id }) => price_set_id ?? []),
    );
}

export async function dishesWithStockLevel(
    scope: MedusaContainer,
    levelId: string,
): Promise<string[]> {
    const [level] = await scope
        .resolve(Modules.INVENTORY)
        .listInventoryLevels({ id: levelId }, WITH_DELETED);
    if (!level) {
        return [];
    }
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'product_variant_inventory_item',
            fields: ['variant_id'],
            filters: { inventory_item_id: level.inventory_item_id },
        });
    return dishesWithVariants(
        scope,
        LinkedVariants.parse(data).map(({ variant_id }) => variant_id),
    );
}

export async function dishesLinkedTo(
    scope: MedusaContainer,
    entity: 'product_category' | 'product_tag',
    id: string,
): Promise<string[]> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({ entity, fields: ['products.id'], filters: { id } });
    return WithProducts.parse(data).flatMap(({ products }) =>
        (products ?? []).flatMap((product) => product?.id ?? []),
    );
}
