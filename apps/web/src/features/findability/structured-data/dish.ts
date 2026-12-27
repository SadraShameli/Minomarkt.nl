import type {
    Category,
    Dish,
    DishReview,
} from '@minomarkt/shared/shapes/catalogue';
import { SHOP_NAME } from '@minomarkt/shared/shop-name';
import type { ProductLeaf } from 'schema-dts';

import { lowestPrice, offerNode, stateOfDish } from './offer';
import { ratingNode, reviewNodes } from './reviews';
import { fullAddress, type ShopFacts } from './shop-facts';
import { withoutEmpty } from './without-empty';

interface ShownDish {
    readonly address: string;
    readonly categories: readonly Pick<Category, 'id' | 'kind' | 'name'>[];
    readonly dish: Dish;
    readonly reviews: readonly DishReview[];
}

export const SHOP_BRAND = { '@type': 'Brand', name: SHOP_NAME } as const;

export function categoriesOf<Known extends Pick<Category, 'id'>>(
    { categoryIds }: Pick<Dish, 'categoryIds'>,
    categories: readonly Known[],
): readonly Known[] {
    return categoryIds.flatMap((categoryId) =>
        categories.filter(({ id }) => id === categoryId),
    );
}

export function dishNode(
    { address, categories, dish, reviews }: ShownDish,
    { siteAddress }: Pick<ShopFacts, 'siteAddress'>,
): ProductLeaf | null {
    const priceCents = lowestPrice(dish);
    const rating = ratingNode(dish.rating, reviews);
    const shownReviews = reviewNodes(reviews);
    if (priceCents === null && rating === null && shownReviews.length === 0) {
        return null;
    }
    const url = fullAddress(address, { siteAddress });
    const ownCategories = categoriesOf(dish, categories);
    return withoutEmpty({
        '@id': `${url}#product`,
        '@type': 'Product',
        aggregateRating: rating,
        brand: SHOP_BRAND,
        category: ownCategories[0]?.name ?? null,
        description: dish.text || dish.description,
        image: [
            ...new Set(
                dish.photos.map((photo) =>
                    fullAddress(photo.address, { siteAddress }),
                ),
            ),
        ],
        name: dish.name,
        offers:
            priceCents === null
                ? null
                : offerNode({
                      address: url,
                      lines: [
                          {
                              categoryKinds: ownCategories.map(
                                  ({ kind }) => kind,
                              ),
                              name: dish.name,
                              packaged: dish.packaged,
                          },
                      ],
                      priceCents,
                      siteAddress,
                      state: stateOfDish(dish.availability),
                      wasCents: null,
                  }),
        review: shownReviews,
        sku: dish.productNumber || dish.googleId,
        url,
        weight:
            dish.weightGrams === null || dish.weightGrams === 0
                ? null
                : {
                      '@type': 'QuantitativeValue' as const,
                      unitCode: 'GRM',
                      value: dish.weightGrams,
                  },
    });
}
