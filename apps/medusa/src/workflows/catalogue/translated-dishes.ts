import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules, ProductStatus } from '@medusajs/framework/utils';

import { CHOICES_MODULE } from '~/modules/choices/index';
import type { ChoicesService } from '~/modules/choices/service';
import { DISH_MODULE } from '~/modules/dish/index';
import type { DishService } from '~/modules/dish/service';
import { PACKAGES_MODULE } from '~/modules/packages/index';
import type { PackagesService } from '~/modules/packages/service';

import { dishesLinkedTo, dishesWithGroups } from './affected-dishes';
import { dishesWithTerms } from './save-term';

export interface TouchedByWords {
    readonly categoryIds: readonly string[];
    readonly productIds: readonly string[];
}

type FindProducts = (scope: MedusaContainer, id: string) => Promise<string[]>;

const CATEGORY = 'product_category';

const productIdsOf = (rows: readonly { readonly product_id: string }[]) =>
    rows.map(({ product_id }) => product_id);

const FINDERS: ReadonlyMap<string, FindProducts> = new Map<
    string,
    FindProducts
>([
    ['product', async (_scope, id) => [id]],
    [CATEGORY, (scope, id) => dishesLinkedTo(scope, CATEGORY, id)],
    ['product_tag', (scope, id) => dishesLinkedTo(scope, 'product_tag', id)],
    ['choice_group', (scope, id) => dishesWithGroups(scope, [id])],
    [
        'choice',
        async (scope, id) => {
            const choices = await scope
                .resolve<ChoicesService>(CHOICES_MODULE)
                .listChoices({ id });
            return dishesWithGroups(
                scope,
                choices.map(({ group_id }) => group_id),
            );
        },
    ],
    [
        'dish_choice',
        async (scope, id) =>
            productIdsOf(
                await scope
                    .resolve<ChoicesService>(CHOICES_MODULE)
                    .listDishChoices({ id }),
            ),
    ],
    [
        'dish_details',
        async (scope, id) =>
            productIdsOf(
                await scope
                    .resolve<DishService>(DISH_MODULE)
                    .listDishDetails({ id }),
            ),
    ],
    ['dish_term', (scope, id) => dishesWithTerms(scope, [id])],
    [
        'package_details',
        async (scope, id) =>
            productIdsOf(
                await scope
                    .resolve<PackagesService>(PACKAGES_MODULE)
                    .listPackageDetails({ id }),
            ),
    ],
]);

async function readAllProducts(scope: MedusaContainer): Promise<string[]> {
    const products = await scope
        .resolve(Modules.PRODUCT)
        .listProducts(
            { status: ProductStatus.PUBLISHED },
            { select: ['id'], take: null },
        );
    return products.map(({ id }) => id);
}

export async function touchedByWordsOf(
    scope: MedusaContainer,
    reference: string,
    id: string,
): Promise<TouchedByWords> {
    return {
        categoryIds: reference === CATEGORY ? [id] : [],
        productIds: (await FINDERS.get(reference)?.(scope, id)) ?? [],
    };
}

export async function touchedByTranslation(
    scope: MedusaContainer,
    translationId: string,
): Promise<TouchedByWords> {
    const [translation] = await scope
        .resolve(Modules.TRANSLATION)
        .listTranslations({ id: translationId }, { take: 1 });
    if (translation === undefined) {
        return { categoryIds: [], productIds: await readAllProducts(scope) };
    }
    const { reference, reference_id: id } = translation;
    return touchedByWordsOf(scope, reference, id);
}
