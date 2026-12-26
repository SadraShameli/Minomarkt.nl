import type {
    Category,
    Dish,
    Package,
} from '@minomarkt/shared/shapes/catalogue';
import { DishAvailability } from '@minomarkt/shared/values/catalogue';
import type { ProductLeaf } from 'schema-dts';

import { categoriesOf, SHOP_BRAND } from './dish';
import { offerNode, OfferState, requiredChoicesCents } from './offer';
import { fullAddress, photoAddress, type ShopFacts } from './shop-facts';
import { withoutEmpty } from './without-empty';

interface ShownPackage {
    readonly address: string;
    readonly categories: readonly Pick<Category, 'id' | 'kind'>[];
    readonly dishes: readonly Dish[];
    readonly shownPackage: Package;
}

function stateOf(
    { available }: Package,
    dishes: readonly Dish[],
): OfferState {
    if (!available) {
        return OfferState.OutOfStock;
    }
    return dishes.some(
        ({ availability }) => availability === DishAvailability.PreorderOpen,
    )
        ? OfferState.PreOrder
        : OfferState.InStock;
}

export function packageNode(
    { address, categories, dishes, shownPackage }: ShownPackage,
    { siteAddress }: Pick<ShopFacts, 'siteAddress'>,
): ProductLeaf | null {
    const { description, dishesCents, items, name, priceCents, subtitle } =
        shownPackage;
    const contents = items.flatMap(({ dishId, pieces }) =>
        dishes
            .filter(({ id }) => id === dishId)
            .map((dish) => ({ dish, pieces })),
    );
    if (
        priceCents === null ||
        dishesCents === null ||
        contents.length !== items.length
    ) {
        return null;
    }
    const url = fullAddress(address, { siteAddress });
    const choicesCents = contents
        .flatMap(({ dish, pieces }) =>
            requiredChoicesCents(dish.choiceGroups).map(
                (choice) => choice.priceCents * pieces,
            ),
        )
        .reduce((total, cents) => total + cents, 0);
    return withoutEmpty({
        '@id': `${url}#product`,
        '@type': 'Product',
        brand: SHOP_BRAND,
        description: description.trim() || subtitle.trim(),
        image: photoAddress(shownPackage.photo, { siteAddress }),
        name,
        offers: offerNode({
            address: url,
            lines: contents.map(({ dish }) => ({
                categoryKinds: categoriesOf(dish, categories).map(
                    ({ kind }) => kind,
                ),
                name: dish.name,
                packaged: dish.packaged,
            })),
            priceCents: priceCents + choicesCents,
            siteAddress,
            state: stateOf(
                shownPackage,
                contents.map(({ dish }) => dish),
            ),
            wasCents: dishesCents + choicesCents,
        }),
        sku: shownPackage.googleId,
        url,
    });
}
