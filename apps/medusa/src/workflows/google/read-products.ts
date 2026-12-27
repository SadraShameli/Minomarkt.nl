import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import type { Category, Menu } from '@minomarkt/shared/shapes/catalogue';
import { z } from 'zod';

import { readEnvironment } from '~/environment';
import { textOrNull } from '~/lib/text-or-null';
import { assembleCatalogue } from '~/workflows/menu/read-catalogue';
import {
    readStoredCatalogue,
    variantOf,
} from '~/workflows/menu/stored-catalogue';

import {
    buildProduct,
    type GoogleProduct,
    offerIdOf,
    type ProductCategory,
} from './build-product';

const WithNumber = z
    .object({ google_id: z.coerce.string().optional() })
    .nullish();

export interface DishForGoogle {
    readonly build: () => GoogleProduct;
    readonly id: string;
    readonly name: string;
    readonly offerId: string;
}

export interface DishesForGoogle {
    readonly dishes: ReadonlyMap<string, DishForGoogle>;
    readonly readAt: Date;
}

function parentNamesOf(
    category: Category,
    categories: readonly Category[],
): string[] {
    const names: string[] = [];
    const seen = new Set([category.id]);
    let parentId = category.parentId;
    while (parentId !== null && !seen.has(parentId)) {
        seen.add(parentId);
        const parent = categories.find(({ id }) => id === parentId);
        names.unshift(...(parent ? [parent.name] : []));
        parentId = parent?.parentId ?? null;
    }
    return names;
}

function categoriesOf(
    categoryIds: readonly string[],
    { categories }: Menu,
): ProductCategory[] {
    return categories
        .filter(({ id }) => categoryIds.includes(id))
        .map((category) => ({
            kind: category.kind,
            name: category.name,
            parentNames: parentNamesOf(category, categories),
        }));
}

export async function readDishesForGoogle(
    scope: MedusaContainer,
): Promise<DishesForGoogle> {
    const readAt = new Date();
    const stored = await readStoredCatalogue(scope, null, readAt);
    const menu = assembleCatalogue(stored, readAt);
    const { SITE_ADDRESS: siteAddress } = readEnvironment();
    const dishes = menu.dishes
        .filter(({ hiddenFromList }) => !hiddenFromList)
        .map((dish): DishForGoogle => {
            const product = stored.dishes.find(({ id }) => id === dish.id);
            const googleId =
                textOrNull(product?.metadata?.google_id) ?? dish.id;
            const variantId = product
                ? variantOf(product, stored.dishChoices)?.id
                : undefined;
            return {
                build: () =>
                    buildProduct({
                        categories: categoriesOf(dish.categoryIds, menu),
                        dish,
                        googleId,
                        now: readAt,
                        offers:
                            stored.prices.get(variantId ?? '')?.offers ?? [],
                        siteAddress,
                    }),
                id: dish.id,
                name: dish.name,
                offerId: offerIdOf(googleId),
            };
        });
    return { dishes: new Map(dishes.map((dish) => [dish.id, dish])), readAt };
}

export async function readOfferId(
    scope: MedusaContainer,
    dishId: string,
): Promise<string> {
    const [product] = await scope
        .resolve(Modules.PRODUCT)
        .listProducts(
            { id: dishId },
            { select: ['id', 'metadata'], take: 1, withDeleted: true },
        );
    const metadata = WithNumber.parse(product?.metadata);
    return offerIdOf(textOrNull(metadata?.google_id) ?? dishId);
}
