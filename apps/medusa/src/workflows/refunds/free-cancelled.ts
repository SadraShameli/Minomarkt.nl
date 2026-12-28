import type { MedusaContainer } from '@medusajs/framework/types';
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
import { BookingState } from '@minomarkt/shared/values/order';
import { CANCELLED_STATES } from '@minomarkt/shared/values/order-steps';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { readCancelRequest } from '~/modules/orders/history';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { PICKUP_MODULE } from '~/modules/pickup/index';
import type { PickupService } from '~/modules/pickup/service';
import { PointsCause } from '~/modules/points/service';
import { logAction, type LogActionInput } from '~/workflows/access/log-action';
import { settleOrderPoints } from '~/workflows/orders/order-points';
import { readOrderPoints } from '~/workflows/orders/read-order-points';
import { withMoneyFirst } from '~/workflows/orders/whole-order';
import { closeAttempt } from '~/workflows/payments/attempts';
import {
    readActorOfChange,
    readOrderRecord,
    refuseOrder,
} from '~/workflows/place/change-state';
import { readOrderMoney } from '~/workflows/place/read-order-money';
import { freeChoiceStock } from '~/workflows/stock/choice-stock';

import { cancelOpenFulfillment } from './cancel-open-fulfillment';
import { freePlaceAndCoupons } from './free-holds';

async function holdsPlace(
    scope: MedusaContainer,
    orderId: string,
): Promise<boolean> {
    const bookings = await scope
        .resolve<PickupService>(PICKUP_MODULE)
        .listPickupBookings(
            { order_id: orderId, state: BookingState.Active },
            { select: ['id'], take: 1 },
        );
    return bookings.length > 0;
}

async function lineOfCancel(
    scope: MedusaContainer,
    orderId: string,
): Promise<LogActionInput> {
    const request = await readCancelRequest(
        scope.resolve<OrdersService>(ORDERS_MODULE),
        orderId,
    );
    if (!request) {
        throw new Error(`Nobody asked to cancel order ${orderId}.`);
    }
    const { leftToRefundCents } = await readOrderMoney(scope, orderId);
    return {
        action: StaffAction.OrderCancel,
        channel: request.channel,
        details: {
            cause: request.cause ?? undefined,
            from: request.from_state ?? undefined,
            refundCents: leftToRefundCents,
        },
        key: `cancel:${request.id}`,
        person: await readActorOfChange(scope, request),
        result: ActionResult.Done,
        subject: orderId,
    };
}

const planFreeing = createStep(
    'plan-freeing',
    async ({ orderId }: { orderId: string }, { container }) => {
        const { state } = await readOrderRecord(container, orderId);
        if (!CANCELLED_STATES.includes(state)) {
            return refuseOrder(container, orderId);
        }
        const [hasPlace, line, points] = await Promise.all([
            holdsPlace(container, orderId),
            lineOfCancel(container, orderId),
            readOrderPoints(container, orderId, PointsCause.Cancelled),
        ]);
        return new StepResponse({ hasPlace, line, points });
    },
);

export const freeCancelled = createWorkflow(
    'free-cancelled-order',
    (input: WorkflowData<{ orderId: string }>) => {
        withMoneyFirst(input.orderId, () => {
            const order = { orderId: input.orderId };
            const plan = planFreeing(order);
            closeAttempt(order);
            freePlaceAndCoupons(order);
            settleOrderPoints(plan.points);
            freeChoiceStock(order);
            when(
                'cancelled-order-held-a-place',
                { plan },
                (given) => given.plan.hasPlace,
            ).then(() => {
                emitEventStep({
                    eventName: ShopEvent.OrderChanged,
                    data: transform({ input }, (given) => ({
                        orderId: given.input.orderId,
                    })),
                });
            });
            logAction(plan.line);
            cancelOpenFulfillment(input.orderId);
        });
        return new WorkflowResponse(input.orderId);
    },
);
