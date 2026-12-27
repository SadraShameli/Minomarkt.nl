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
import { ProblemCode } from '@minomarkt/shared/problems';
import { BookingState, OrderState } from '@minomarkt/shared/values/order';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { throwProblem } from '~/lib/problem';
import { readLastChange, readRecord } from '~/modules/orders/history';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { PICKUP_MODULE } from '~/modules/pickup/index';
import type { PickupService } from '~/modules/pickup/service';
import { PointsCause } from '~/modules/points/service';

import { logAction, type LogActionInput } from '../access/log-action.ts';
import { settleOrderPoints } from '../orders/order-points.ts';
import { readOrderPoints } from '../orders/read-order-points.ts';
import { withMoneyFirst } from '../orders/whole-order.ts';
import { closeAttempt } from '../payments/close-attempt.ts';
import { readActorOfChange, readStateOfNow } from '../place/change-state.ts';
import { readOrderMoney } from '../place/read-order-money.ts';
import { freeChoiceStock } from '../stock/choice-stock.ts';
import { cancelOpenFulfillment } from './cancel-open-fulfillment.ts';
import { freePlaceAndCoupons } from './free-holds.ts';

const CANCELLED: ReadonlySet<OrderState> = new Set([
    OrderState.CancelRequested,
    OrderState.Cancelled,
]);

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
    const [request] = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderStateChanges(
            { order_id: orderId, to_state: OrderState.CancelRequested },
            { order: { changed_at: 'DESC' }, take: 1 },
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
        const orders = container.resolve<OrdersService>(ORDERS_MODULE);
        const { state } = await readRecord(orders, orderId);
        if (!CANCELLED.has(state)) {
            throwProblem(
                ProblemCode.NotPossibleNow,
                await readStateOfNow(
                    container,
                    state,
                    await readLastChange(orders, orderId),
                ),
            );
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
