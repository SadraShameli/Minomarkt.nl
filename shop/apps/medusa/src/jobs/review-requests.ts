import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { OrderState } from '@minomarkt/shared/values/order';
import { subDays } from 'date-fns';
import { z } from 'zod';

import { defineJob, type JobResult } from '../lib/jobs/run-job.ts';
import { ORDERS_MODULE } from '../modules/orders/index.ts';
import type { OrdersService } from '../modules/orders/service.ts';
import { REVIEWS_MODULE } from '../modules/reviews/index.ts';
import type { ReviewsService } from '../modules/reviews/service.ts';
import { DAYS_AFTER_PICKUP } from '../workflows/review-requests/judge.ts';
import { planReviewRequest } from '../workflows/review-requests/plan-review-request.ts';
import { sendReviewRequests } from '../workflows/review-requests/send-review-requests.ts';

const StoredOrders = z.array(
    z.object({
        id: z.string(),
        metadata: z.object({ old_id: z.unknown() }).partial().nullish(),
    }),
);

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
    const [requests, { data }] = await Promise.all([
        scope
            .resolve<ReviewsService>(REVIEWS_MODULE)
            .listReviewRequests({ order_id: ids }, { select: ['order_id'] }),
        scope.resolve(ContainerRegistrationKeys.QUERY).graph({
            entity: 'order',
            fields: ['id', 'metadata'],
            filters: { id: ids },
        }),
    ]);
    const planned = new Set(requests.map((request) => request.order_id));
    const madeHere = new Set(
        StoredOrders.parse(data)
            .filter(({ metadata }) => metadata?.old_id === undefined)
            .map(({ id }) => id),
    );
    return ids.filter((id) => !planned.has(id) && madeHere.has(id));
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
