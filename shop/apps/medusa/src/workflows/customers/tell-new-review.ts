import type { MedusaContainer } from '@medusajs/framework/types';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { ReviewState } from '@minomarkt/shared/values/people';
import { subDays } from 'date-fns';

import { doEach } from '~/lib/do-each';
import { REVIEWS_MODULE } from '~/modules/reviews/index';
import type { ReviewsService } from '~/modules/reviews/service';
import { SYSTEM_MODULE } from '~/modules/system/index';
import type { SystemService } from '~/modules/system/service';
import { readDishPhotos } from '../messages/dish-photos.ts';
import { AlertPlace, raiseAlertAlone } from '../messages/raise-alert.ts';
import type { ReviewRow } from './approve-review.ts';
import { showReviews } from './read/reviews.ts';

const REVIEW_SUBJECT = 'review';
const DAYS_TO_LOOK_BACK = 7;

function dashboardKeyOf(reviewId: string): string {
    return `alert:${AlertKind.ReviewNew}:${reviewId}:${AlertPlace.Dashboard}`;
}

async function tellReviews(
    scope: MedusaContainer,
    rows: readonly ReviewRow[],
): Promise<void> {
    if (rows.length === 0) {
        return;
    }
    const [reviews, photos] = await Promise.all([
        showReviews(scope, rows),
        readDishPhotos(
            scope,
            rows.map((row) => row.dish_id),
        ),
    ]);
    await doEach(reviews, async (review) => {
        if (review.stars === null || review.text === null) {
            return;
        }
        await raiseAlertAlone(scope).run({
            input: {
                kind: AlertKind.ReviewNew,
                subject: { id: review.id, type: REVIEW_SUBJECT },
                values: {
                    dish: {
                        choices: [],
                        ...review.dish,
                        photo: photos.get(review.dish.id) ?? null,
                        priceCents: null,
                    },
                    name: review.name ?? '',
                    realBuyer: review.realBuyer,
                    reviewId: review.id,
                    stars: review.stars,
                    text: review.text,
                },
            },
        });
    });
}

export async function tellNewReview(
    scope: MedusaContainer,
    reviewId: string,
): Promise<void> {
    const rows = await scope
        .resolve<ReviewsService>(REVIEWS_MODULE)
        .listReviews(
            { id: reviewId, state: ReviewState.Waiting },
            { take: 1 },
        );
    await tellReviews(scope, rows);
}

export async function tellForgottenReviews(
    scope: MedusaContainer,
): Promise<number> {
    const rows = await scope
        .resolve<ReviewsService>(REVIEWS_MODULE)
        .listReviews(
            {
                old_id: null,
                received_at: {
                    $gte: subDays(new Date(), DAYS_TO_LOOK_BACK),
                },
                state: ReviewState.Waiting,
            },
            { order: { received_at: 'ASC' } },
        );
    const told = await scope
        .resolve<SystemService>(SYSTEM_MODULE)
        .listMessages(
            { key: rows.map(({ id }) => dashboardKeyOf(id)) },
            { select: ['id', 'key'] },
        );
    const known = new Set(told.map(({ key }) => key));
    const forgotten = rows.filter(({ id }) => !known.has(dashboardKeyOf(id)));
    await tellReviews(scope, forgotten);
    return forgotten.length;
}
