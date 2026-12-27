import type { MedusaContainer } from '@medusajs/framework/types';
import type { Id } from '@minomarkt/shared/shapes/basics';
import type { DishReviews } from '@minomarkt/shared/shapes/catalogue';
import { ReviewState } from '@minomarkt/shared/values/people';

import { REVIEWS_MODULE } from '~/modules/reviews/index';
import type { ReviewsService } from '~/modules/reviews/service';

const MOST_REVIEWS = 20;

export async function readDishReviews(
    scope: MedusaContainer,
    dishId: Id,
): Promise<DishReviews> {
    const reviews = await scope
        .resolve<ReviewsService>(REVIEWS_MODULE)
        .listReviews(
            { dish_id: dishId, state: ReviewState.Approved },
            { order: { received_at: 'DESC' }, take: MOST_REVIEWS },
        );
    return {
        reviews: reviews.map((review) => ({
            id: review.id,
            name: review.name,
            stars: review.stars,
            text: review.text ?? '',
            realBuyer: review.order_line_id !== null,
            answer: review.answer,
            at: review.received_at.toISOString(),
        })),
    };
}
