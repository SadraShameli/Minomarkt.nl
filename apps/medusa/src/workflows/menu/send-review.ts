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
import type { CustomerReview } from '@minomarkt/shared/shapes/people';
import { OrderState } from '@minomarkt/shared/values/order';
import { ActorKind, ReviewState } from '@minomarkt/shared/values/people';
import { subHours } from 'date-fns';
import { z } from 'zod';

import { idsOf } from '~/lib/ids-of';
import { SmallLock, underSmallLock, withOrderLock } from '~/lib/locks';
import { throwProblem } from '~/lib/problem';
import { DISH_MODULE } from '~/modules/dish/index';
import type { DishService } from '~/modules/dish/service';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { PEOPLE_MODULE } from '~/modules/people/index';
import type { PeopleService } from '~/modules/people/service';
import { REVIEWS_MODULE } from '~/modules/reviews/index';
import type { ReviewsService } from '~/modules/reviews/service';

const NamedCustomers = z.array(z.object({ first_name: z.string().nullish() }));

const OrdersWithLines = z.array(
    z.object({
        id: z.string(),
        items: z
            .array(
                z
                    .object({
                        id: z.string(),
                        product_id: z.string().nullish(),
                        quantity: z.coerce.number(),
                    })
                    .nullable(),
            )
            .nullish(),
    }),
);

const REPEAT_HOURS = 24;

const OrdersWithLines = z.array(
    z.object({
        id: z.string(),
        items: z
            .array(
                z
                    .object({
                        id: z.string(),
                        product_id: z.string().nullish(),
                        quantity: z.coerce.number(),
                    })
                    .nullable(),
            )
            .nullish(),
    }),
);

export type Reviewer =
    | { kind: typeof ActorKind.Customer; customerId: string }
    | {
          kind: typeof ActorKind.Guest;
          emailKey: string | null;
          name: string;
      };

export interface SendReviewInput {
    readonly actor: Reviewer;
    readonly review: CustomerReview;
}

interface BoughtLine {
    readonly lineId: string;
    readonly orderId: string;
}

interface SavedReview {
    readonly isNew: boolean;
    readonly reviewId: string;
}

interface SaveReviewInput {
    readonly name: string | null;
    readonly orderId: string | null;
    readonly sent: SendReviewInput;
}

function customerOf(actor: Reviewer): string | null {
    return actor.kind === ActorKind.Customer ? actor.customerId : null;
}

function emailKeyOf(actor: Reviewer): string | null {
    return actor.kind === ActorKind.Guest ? actor.emailKey : null;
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
        { order_id: idsOf(own), state: OrderState.PickedUp },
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
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'order',
            fields: ['id', 'items.id', 'items.product_id', 'items.quantity'],
            filters: { id: [...orderIds] },
        });
    const orders = OrdersWithLines.parse(data);
    const bought = orderIds.flatMap((orderId) =>
        (orders.find(({ id }) => id === orderId)?.items ?? []).flatMap(
            (item) =>
                item !== null &&
                item.product_id === dishId &&
                item.quantity > 0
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

async function findRepeat(
    reviews: ReviewsService,
    { actor, review: { dishId, stars, text } }: SendReviewInput,
): Promise<string | null> {
    const [earlier] = await reviews.listReviews({
        customer_id: customerOf(actor),
        dish_id: dishId,
        email_key: emailKeyOf(actor),
        received_at: { $gte: subHours(new Date(), REPEAT_HOURS) },
        stars,
        text,
    });
    return earlier?.id ?? null;
}

const checkDishStep = createStep(
    'check-reviewed-dish',
    async (dishId: string, { container }) => {
        const [details, { data: published }] = await Promise.all([
            container
                .resolve<DishService>(DISH_MODULE)
                .listDishDetails({ product_id: dishId }),
            container.resolve(ContainerRegistrationKeys.QUERY).graph({
                entity: 'product',
                fields: ['id'],
                filters: { id: dishId, status: ProductStatus.PUBLISHED },
            }),
        ]);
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
        const [[profile], { data }] = await Promise.all([
            container
                .resolve<PeopleService>(PEOPLE_MODULE)
                .listCustomerProfiles({ customer_id: actor.customerId }),
            container.resolve(ContainerRegistrationKeys.QUERY).graph({
                entity: 'customer',
                fields: ['first_name'],
                filters: { id: actor.customerId },
            }),
        ]);
        const [customer] = NamedCustomers.parse(data);
        return new StepResponse<string | null>(
            [profile?.display_name, customer?.first_name].find(Boolean) ?? null,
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
        const customerId = customerOf(sent.actor);
        const emailKey = emailKeyOf(sent.actor);
        const reviews = container.resolve<ReviewsService>(REVIEWS_MODULE);
        const saved = await underSmallLock(
            container,
            SmallLock.reviewer(customerId ?? emailKey ?? ''),
            async (): Promise<SavedReview> => {
                const repeatedId = await findRepeat(reviews, sent);
                if (repeatedId !== null) {
                    return { isNew: false, reviewId: repeatedId };
                }
                const line =
                    orderId === null
                        ? null
                        : await findLineInOrder(container, dishId, orderId);
                const { id } = await reviews.createReviews({
                    customer_id: customerId,
                    dish_id: dishId,
                    email_key: emailKey,
                    name,
                    order_line_id: line?.lineId ?? null,
                    received_at: new Date(),
                    stars,
                    state: ReviewState.Waiting,
                    text,
                });
                return { isNew: true, reviewId: id };
            },
        );
        return new StepResponse(saved, saved);
    },
    async (saved, { container }) => {
        if (saved?.isNew) {
            await container
                .resolve<ReviewsService>(REVIEWS_MODULE)
                .deleteReviews(saved.reviewId);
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
        const saved = transform(
            { fromBuyer, fromOther },
            (both) => both.fromBuyer ?? both.fromOther,
        );
        const received = transform({ saved }, (work) => ({
            reviewId: work.saved?.reviewId,
        }));
        when(
            'the-review-is-new',
            { saved },
            (work) => work.saved?.isNew === true,
        ).then(() => {
            emitEventStep({
                eventName: ShopEvent.ReviewReceived,
                data: received,
            });
        });
        return new WorkflowResponse(received);
    },
);
