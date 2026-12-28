import {
    createStep,
    StepResponse,
    transform,
    type WorkflowData,
} from '@medusajs/framework/workflows-sdk';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';

import { REVIEWS_MODULE } from '~/modules/reviews/index';
import type { ReviewsService } from '~/modules/reviews/service';
import { readDishPhotos } from '~/workflows/messages/dish-photos';
import { raiseAlert } from '~/workflows/messages/raise-alert';

import { showReviews } from './read/reviews';

const REVIEW_SUBJECT = 'review';

const readNewReviewStep = createStep(
    'read-new-review',
    async (reviewId: string, { container }) => {
        const rows = await container
            .resolve<ReviewsService>(REVIEWS_MODULE)
            .listReviews({ id: reviewId }, { take: 1 });
        const [[review], photos] = await Promise.all([
            showReviews(container, rows),
            readDishPhotos(
                container,
                rows.map((row) => row.dish_id),
            ),
        ]);
        if (!review) {
            throw new Error(`The new review ${reviewId} is gone`);
        }
        return new StepResponse({
            dish: {
                choices: [],
                ...review.dish,
                photo: photos.get(review.dish.id) ?? null,
                priceCents: null,
            },
            name: review.name ?? '',
            realBuyer: review.realBuyer,
            reviewId,
            stars: review.stars,
            text: review.text,
        });
    },
);

export function tellNewReview(reviewId: WorkflowData<string>): void {
    raiseAlert(
        AlertKind.ReviewNew,
        transform({ reviewId }, ({ reviewId: id }) => ({
            id,
            type: REVIEW_SUBJECT,
        })),
        readNewReviewStep(reviewId),
    );
}
