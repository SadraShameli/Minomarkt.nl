import { lowestPrice } from '@minomarkt/money';
import type {
    Category,
    Dish,
    DishReview,
} from '@minomarkt/shared/shapes/catalogue';
import { SHOP_NAME } from '@minomarkt/shared/shop-name';
import { CategoryKind } from '@minomarkt/shared/values/catalogue';
import type { CategoryCode, ProductLeaf } from 'schema-dts';

import { offerNode, stateOfDish } from './offer';
import { ratingNode, reviewNodes } from './reviews';
import { fullAddress, type Site, withoutEmpty } from './shop-facts';

interface ShownDish {
    readonly address: string;
    readonly categories: readonly Pick<Category, 'id' | 'kind'>[];
    readonly dish: Dish;
    readonly reviews: readonly DishReview[];
}

export const SHOP_BRAND = { '@type': 'Brand', name: SHOP_NAME } as const;

const GOOGLE_CATEGORIES =
    'https://www.google.com/basepages/producttype/taxonomy-with-ids.en-US.txt';

const GoogleCategory = {
    Drinks: '413',
    Meals: '499988',
    Pastries: '5750',
} as const;

const CATEGORY_OF_KIND: Partial<Record<CategoryKind, string>> = {
    [CategoryKind.Desserts]: GoogleCategory.Pastries,
    [CategoryKind.Drinks]: GoogleCategory.Drinks,
};

function googleCategory(kind: Category['kind'] | undefined): CategoryCode {
    return {
        '@type': 'CategoryCode',
        codeValue: (kind && CATEGORY_OF_KIND[kind]) ?? GoogleCategory.Meals,
        inCodeSet: GOOGLE_CATEGORIES,
    };
}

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
    site: Site,
): ProductLeaf | null {
    const priceCents = lowestPrice(dish);
    const rating = ratingNode(dish.rating, reviews);
    const shownReviews = reviewNodes(reviews);
    if (priceCents === null && rating === null && shownReviews.length === 0) {
        return null;
    }
    const url = fullAddress(address, site);
    const ownCategories = categoriesOf(dish, categories);
    return withoutEmpty({
        '@id': `${url}#product`,
        '@type': 'Product',
        aggregateRating: rating,
        brand: SHOP_BRAND,
        category: googleCategory(ownCategories[0]?.kind),
        description: dish.text || dish.description,
        image: [
            ...new Set(
                dish.photos.map((photo) => fullAddress(photo.address, site)),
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
                              packaged: dish.packaged,
                          },
                      ],
                      priceCents,
                      siteAddress: site.siteAddress,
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
