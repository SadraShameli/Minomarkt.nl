import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { addMinutes, momentOf } from '@minomarkt/shared/dates';
import type { ShopEvent, ShopEventContent } from '@minomarkt/shared/events';
import { OrderState } from '@minomarkt/shared/values/order';
import { ReviewRequestState } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { withOrderLock } from '../../lib/locks.ts';
import { readRecord } from '../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { REVIEWS_MODULE } from '../../modules/reviews/index.ts';
import type { ReviewsService } from '../../modules/reviews/service.ts';
import { readSettings } from '../../modules/system/settings/read.ts';
import { readCustomerOrder } from '../orders/read/customer-order.ts';

const MINUTES_PER_HOUR = 60;

export type PickedUpOrder = ShopEventContent<typeof ShopEvent.OrderPickedUp>;

interface PlannedBefore {
    readonly dueAt: Date | null;
    readonly id: string;
    readonly isNew: boolean;
}

async function readDueMoment(
    scope: MedusaContainer,
    orderId: string,
): Promise<Date | null> {
    const { picked_up_at: pickedUpAt, state } = await readRecord(
        scope.resolve<OrdersService>(ORDERS_MODULE),
        orderId,
    );
    if (state !== OrderState.PickedUp || pickedUpAt === null) {
        return null;
    }
    const [{ pickup }, { delayHours }] = await Promise.all([
        readCustomerOrder(scope, orderId),
        readSettings(SettingGroup.Reviews),
    ]);
    const end =
        pickup === null ? pickedUpAt : momentOf(pickup.day, pickup.end);
    return addMinutes(end, delayHours * MINUTES_PER_HOUR);
}

const savePlan = createStep(
    'save-review-request-plan',
    async ({ orderId }: PickedUpOrder, { container }) => {
        const dueAt = await readDueMoment(container, orderId);
        if (dueAt === null) {
            return new StepResponse(false, null);
        }
        const reviews = container.resolve<ReviewsService>(REVIEWS_MODULE);
        const [known] = await reviews.listReviewRequests(
            { order_id: orderId },
            { take: 1 },
        );
        if (!known) {
            const { id } = await reviews.createReviewRequests({
                due_at: dueAt,
                order_id: orderId,
            });
            const added: PlannedBefore = { dueAt: null, id, isNew: true };
            return new StepResponse(true, added);
        }
        if (known.state !== ReviewRequestState.Planned) {
            return new StepResponse(false, null);
        }
        await reviews.updateReviewRequests({ due_at: dueAt, id: known.id });
        const before: PlannedBefore = {
            dueAt: known.due_at,
            id: known.id,
            isNew: false,
        };
        return new StepResponse(true, before);
    },
    async (before, { container }) => {
        if (!before) {
            return;
        }
        const reviews = container.resolve<ReviewsService>(REVIEWS_MODULE);
        await (before.isNew
            ? reviews.deleteReviewRequests(before.id)
            : reviews.updateReviewRequests({
                  due_at: before.dueAt,
                  id: before.id,
              }));
    },
);

export const planReviewRequest = createWorkflow(
    'plan-review-request',
    (input: WorkflowData<PickedUpOrder>) =>
        new WorkflowResponse(
            withOrderLock(input.orderId, () => savePlan(input)),
        ),
);
