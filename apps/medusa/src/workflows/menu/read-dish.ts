import type { MedusaContainer } from '@medusajs/framework/types';
import {
    type Category,
    type Dish,
    DishCard,
    type DishPage,
    type DishReview,
    type PackagePage,
} from '@minomarkt/shared/shapes/catalogue';
import { CategoryKind } from '@minomarkt/shared/values/catalogue';
import { DEFAULT_LOCALE, type Locale } from '@minomarkt/shared/values/locale';
import { ReviewState } from '@minomarkt/shared/values/people';

import { REVIEWS_MODULE } from '~/modules/reviews/index';
import type { ReviewsService } from '~/modules/reviews/service';

import { isOrderable } from './dish-state';
import { readCatalogue } from './read-catalogue';

const MOST_REVIEWS = 20;
const LONGEST_ROW = 6;

const { Desserts, Drinks, Salads } = CategoryKind;

function companionsOf(kind: CategoryKind): readonly CategoryKind[] {
    if (kind === Drinks) {
        return [];
    }
    if (kind === Desserts) {
        return [Drinks];
    }
    return kind === Salads ? [Drinks, Desserts] : [Drinks, Salads, Desserts];
}

function inTurn(rows: readonly (readonly Dish[])[]): Dish[] {
    const turns = Math.max(0, ...rows.map(({ length }) => length));
    return Array.from({ length: turns }, (_, turn) =>
        rows.flatMap((row) => row[turn] ?? []),
    ).flat();
}

export function relatedDishes(
    dish: Dish,
    dishes: readonly Dish[],
    categories: readonly Category[],
): Dish[] {
    const kinds = new Map(categories.map(({ id, kind }) => [id, kind]));
    const kindOf = ({ categoryIds }: Dish): CategoryKind | null =>
        kinds.get(categoryIds[0] ?? '') ?? null;
    const kind = kindOf(dish);
    if (kind === null) {
        return [];
    }
    const place = dishes.findIndex(({ id }) => id === dish.id);
    const isShown = (other: Dish): boolean =>
        other.id !== dish.id && !other.hiddenFromList && isOrderable(other);
    const next = [
        ...dishes.slice(place + 1),
        ...dishes.slice(0, Math.max(0, place)),
    ].filter((other) => isShown(other) && kindOf(other) === kind);
    const companions = companionsOf(kind).map((companion) =>
        dishes.filter((other) => isShown(other) && kindOf(other) === companion),
    );
    return [...next, ...inTurn(companions)].slice(0, LONGEST_ROW);
}

async function readReviews(
    scope: MedusaContainer,
    dishId: string,
): Promise<DishReview[]> {
    const reviews = await scope
        .resolve<ReviewsService>(REVIEWS_MODULE)
        .listReviews(
            { dish_id: dishId, state: ReviewState.Approved },
            { order: { received_at: 'DESC' }, take: MOST_REVIEWS },
        );
    return reviews.map((review) => ({
        id: review.id,
        name: review.name,
        stars: review.stars,
        text: review.text ?? '',
        realBuyer: review.order_line_id !== null,
        answer: review.answer,
        at: review.received_at.toISOString(),
    }));
}

export async function readDish(
    scope: MedusaContainer,
    address: string,
    draftId: string | null = null,
    language: Locale = DEFAULT_LOCALE,
): Promise<DishPage | null> {
    const { categories, dishes } = await readCatalogue(
        scope,
        draftId,
        language,
    );
    const dish = dishes.find((candidate) => candidate.address === address);
    return dish
        ? {
              dish,
              related: relatedDishes(dish, dishes, categories).map((other) =>
                  DishCard.parse(other),
              ),
              reviews: await readReviews(scope, dish.id),
          }
        : null;
}

export async function readPackage(
    scope: MedusaContainer,
    address: string,
    draftId: string | null = null,
    language: Locale = DEFAULT_LOCALE,
): Promise<PackagePage | null> {
    const { dishes, packages } = await readCatalogue(scope, draftId, language);
    const found = packages.find((candidate) => candidate.address === address);
    return found
        ? {
              package: found,
              dishes: dishes.filter(({ id }) =>
                  found.items.some(({ dishId }) => dishId === id),
              ),
              related: packages
                  .filter(({ id }) => id !== found.id)
                  .slice(0, LONGEST_ROW),
          }
        : null;
}
