import type { MedusaContainer } from '@medusajs/framework/types';
import {
    DishCard,
    type DishPage,
    type DishReview,
} from '@minomarkt/shared/shapes/catalogue';
import { ReviewState } from '@minomarkt/shared/values/people';

import { REVIEWS_MODULE } from '../../modules/reviews/index.ts';
import type { ReviewsService } from '../../modules/reviews/service.ts';
import { readCatalogue } from './read-catalogue.ts';
import { relatedDishes } from './related-dishes.ts';

const MOST_REVIEWS = 20;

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
    { withDraft = false }: { readonly withDraft?: boolean } = {},
): Promise<DishPage | null> {
    const { categories, dishes } = await readCatalogue(
        scope,
        withDraft ? address : null,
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
