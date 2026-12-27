import type { MedusaContainer } from '@medusajs/framework/types';
import { OrderState } from '@minomarkt/shared/values/order';
import { subDays } from 'date-fns';

import { defineJob, type JobResult } from '../lib/jobs/run-job.ts';
import { ORDERS_MODULE } from '../modules/orders/index.ts';
import type { OrdersService } from '../modules/orders/service.ts';
import { REVIEWS_MODULE } from '../modules/reviews/index.ts';
import type { ReviewsService } from '../modules/reviews/service.ts';
import { DAYS_AFTER_PICKUP } from '../workflows/review-requests/judge.ts';
import { planReviewRequest } from '../workflows/review-requests/plan-review-request.ts';
import { sendReviewRequests } from '../workflows/review-requests/send-review-requests.ts';

async function findUnplanned(scope: MedusaContainer): Promise<string[]> {
    const pickedUp = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords(
            {
                picked_up_at: { $gte: subDays(new Date(), DAYS_AFTER_PICKUP) },
                state: OrderState.PickedUp,
            },
            { select: ['order_id'] },
        );
    const ids = pickedUp.map(({ order_id: orderId }) => orderId);
    if (ids.length === 0) {
        return [];
    }
    const requests = await scope
        .resolve<ReviewsService>(REVIEWS_MODULE)
        .listReviewRequests({ order_id: ids }, { select: ['order_id'] });
    const planned = new Set(requests.map((request) => request.order_id));
    return ids.filter((id) => !planned.has(id));
}

export async function askForReviews(
    scope: MedusaContainer,
): Promise<JobResult> {
    const faults: unknown[] = [];
    const missing = await findUnplanned(scope);
    for (const orderId of missing) {
        try {
            await planReviewRequest(scope).run({ input: { orderId } });
        } catch (error) {
            faults.push(error);
        }
    }
    try {
        const states = await sendReviewRequests(scope);
        if (faults.length === 0) {
            return { missing: missing.length, ...states };
        }
    } catch (error) {
        faults.push(error);
    }
    throw new AggregateError(faults, 'Not every review request was handled');
}

const reviewRequests = defineJob({
    name: 'review-requests',
    times: '11:00',
    work: askForReviews,
});

export default reviewRequests;

export const config = reviewRequests.config;
