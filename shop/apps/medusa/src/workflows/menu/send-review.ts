import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    ProductStatus,
} from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { emitEventStep } from '@medusajs/medusa/core-flows';
import { ShopEvent } from '@minomarkt/shared/events';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Id, LONGEST_EMAIL } from '@minomarkt/shared/shapes/basics';
import { OrderState } from '@minomarkt/shared/values/order';
import { ActorKind, ReviewState } from '@minomarkt/shared/values/people';
import { z } from 'zod';

import { withOrderLock } from '../../lib/locks.ts';
import { throwProblem } from '../../lib/problem.ts';
import { DISH_MODULE } from '../../modules/dish/index.ts';
import type { DishService } from '../../modules/dish/service.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { PEOPLE_MODULE } from '../../modules/people/index.ts';
import type { PeopleService } from '../../modules/people/service.ts';
import { REVIEWS_MODULE } from '../../modules/reviews/index.ts';
import type { ReviewsService } from '../../modules/reviews/service.ts';

const MOST_STARS = 5;
const LONGEST_REVIEW = 2000;
const LONGEST_REVIEWER_NAME = 245;

export const CustomerReview = z.object({
    dishId: Id,
    stars: z.int().min(1).max(MOST_STARS),
    text: z.string().trim().min(1).max(LONGEST_REVIEW),
    orderKey: Id.optional().catch(undefined),
});
export type CustomerReview = z.infer<typeof CustomerReview>;

export const GuestReview = CustomerReview.extend({
    name: z.string().trim().min(1).max(LONGEST_REVIEWER_NAME),
    email: z.string().trim().min(1).max(LONGEST_EMAIL).pipe(z.email()),
});
export type GuestReview = z.infer<typeof GuestReview>;

export type Reviewer =
    | { kind: typeof ActorKind.Customer; customerId: string }
    | { kind: typeof ActorKind.Guest; name: string };

export interface SendReviewInput {
    readonly actor: Reviewer;
    readonly review: CustomerReview;
}

interface BoughtLine {
    readonly lineId: string;
    readonly orderId: string;
}

interface SaveReviewInput {
    readonly name: string | null;
    readonly orderId: string | null;
    readonly sent: SendReviewInput;
}

function customerOf(actor: Reviewer): string | null {
    return actor.kind === ActorKind.Customer ? actor.customerId : null;
}

async function readPickedUpOrders(
    scope: MedusaContainer,
    { actor, review }: SendReviewInput,
): Promise<string[]> {
    const orders = scope.resolve<OrdersService>(ORDERS_MODULE);
    const byKey = review.orderKey
        ? await orders.listOrderRecords({
              access_key: review.orderKey,
              state: OrderState.PickedUp,
          })
        : [];
    const customerId = customerOf(actor);
    if (customerId === null) {
        return byKey.map((record) => record.order_id);
    }
    const { data: own } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'order',
            fields: ['id'],
            filters: { customer_id: customerId },
        });
    const byAccount = await orders.listOrderRecords(
        { order_id: own.map(({ id }) => id), state: OrderState.PickedUp },
        { order: { picked_up_at: 'DESC' } },
    );
    return [
        ...new Set([...byKey, ...byAccount].map((record) => record.order_id)),
    ];
}

async function findFreeLine(
    scope: MedusaContainer,
    dishId: string,
    orderIds: readonly string[],
): Promise<BoughtLine | null> {
    if (orderIds.length === 0) {
        return null;
    }
    const { data: orders } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'order',
            fields: ['id', 'items.id', 'items.product_id', 'items.quantity'],
            filters: { id: [...orderIds] },
        });
    const bought = orderIds.flatMap((orderId) =>
        (orders.find(({ id }) => id === orderId)?.items ?? []).flatMap(
            (item) =>
                item !== null &&
                item.product_id === dishId &&
                Number(item.quantity) > 0
                    ? [{ lineId: item.id, orderId }]
                    : [],
        ),
    );
    const reviewed = await scope
        .resolve<ReviewsService>(REVIEWS_MODULE)
        .listReviews({ order_line_id: bought.map(({ lineId }) => lineId) });
    const taken = new Set(reviewed.map((review) => review.order_line_id));
    return bought.find(({ lineId }) => !taken.has(lineId)) ?? null;
}

async function findLineInOrder(
    scope: MedusaContainer,
    dishId: string,
    orderId: string,
): Promise<BoughtLine | null> {
    const pickedUp = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords({
            order_id: orderId,
            state: OrderState.PickedUp,
        });
    return findFreeLine(
        scope,
        dishId,
        pickedUp.map((record) => record.order_id),
    );
}

const checkDishStep = createStep(
    'check-reviewed-dish',
    async (dishId: string, { container }) => {
        const details = await container
            .resolve<DishService>(DISH_MODULE)
            .listDishDetails({ product_id: dishId });
        const { data: published } = await container
            .resolve(ContainerRegistrationKeys.QUERY)
            .graph({
                entity: 'product',
                fields: ['id'],
                filters: { id: dishId, status: ProductStatus.PUBLISHED },
            });
        if (details.length === 0 || published.length === 0) {
            throwProblem(ProblemCode.NotFound, {});
        }
        return new StepResponse(dishId);
    },
);

const readReviewerNameStep = createStep(
    'read-reviewer-name',
    async (actor: Reviewer, { container }) => {
        if (actor.kind === ActorKind.Guest) {
            return new StepResponse<string | null>(actor.name);
        }
        const [profile] = await container
            .resolve<PeopleService>(PEOPLE_MODULE)
            .listCustomerProfiles({ customer_id: actor.customerId });
        const { data } = await container
            .resolve(ContainerRegistrationKeys.QUERY)
            .graph({
                entity: 'customer',
                fields: ['first_name'],
                filters: { id: actor.customerId },
            });
        return new StepResponse<string | null>(
            [profile?.display_name, data[0]?.first_name].find(Boolean) ??
                null,
        );
    },
);

const findOrderStep = createStep(
    'find-reviewed-order',
    async (sent: SendReviewInput, { container }) => {
        const line = await findFreeLine(
            container,
            sent.review.dishId,
            await readPickedUpOrders(container, sent),
        );
        return new StepResponse({ orderId: line?.orderId ?? null });
    },
);

const saveReviewStep = createStep(
    'save-review',
    async ({ name, orderId, sent }: SaveReviewInput, { container }) => {
        const { dishId, stars, text } = sent.review;
        const line =
            orderId === null
                ? null
                : await findLineInOrder(container, dishId, orderId);
        const review = await container
            .resolve<ReviewsService>(REVIEWS_MODULE)
            .createReviews({
                customer_id: customerOf(sent.actor),
                dish_id: dishId,
                name,
                order_line_id: line?.lineId ?? null,
                received_at: new Date(),
                stars,
                state: ReviewState.Waiting,
                text,
            });
        return new StepResponse(review.id, review.id);
    },
    async (reviewId, { container }) => {
        if (reviewId !== undefined) {
            await container
                .resolve<ReviewsService>(REVIEWS_MODULE)
                .deleteReviews(reviewId);
        }
    },
);

export const sendReview = createWorkflow(
    'send-review',
    (sent: WorkflowData<SendReviewInput>) => {
        checkDishStep(sent.review.dishId);
        const name = readReviewerNameStep(sent.actor);
        const { orderId } = findOrderStep(sent);
        const fromBuyer = when(
            'review-from-buyer',
            { orderId },
            (found) => found.orderId !== null,
        ).then(() =>
            withOrderLock(
                transform({ orderId }, (found) => found.orderId ?? ''),
                () =>
                    saveReviewStep({ name, orderId, sent }).config({
                        name: 'save-review-from-buyer',
                    }),
            ),
        );
        const fromOther = when(
            'review-from-other',
            { orderId },
            (found) => found.orderId === null,
        ).then(() => saveReviewStep({ name, orderId, sent }));
        const received = transform(
            { fromBuyer, fromOther },
            (saved) => ({ reviewId: saved.fromBuyer ?? saved.fromOther }),
        );
        emitEventStep({
            eventName: ShopEvent.ReviewReceived,
            data: received,
        });
        return new WorkflowResponse(received);
    },
);
