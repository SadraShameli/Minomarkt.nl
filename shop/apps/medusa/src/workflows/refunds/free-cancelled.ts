import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    OrderChangeStatus,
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
import {
    cancelBeginOrderEditWorkflow,
    emitEventStep,
} from '@medusajs/medusa/core-flows';
import { ShopEvent } from '@minomarkt/shared/events';
import { ProblemCode } from '@minomarkt/shared/problems';
import { BookingState, OrderState } from '@minomarkt/shared/values/order';
import { ActorKind } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { throwProblem } from '../../lib/problem.ts';
import { readLastChange, readRecord } from '../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { PICKUP_MODULE } from '../../modules/pickup/index.ts';
import type { PickupService } from '../../modules/pickup/service.ts';
import { PointsCause } from '../../modules/points/service.ts';
import { actorOf } from '../../modules/staff/access/log.ts';
import { STAFF_MODULE } from '../../modules/staff/index.ts';
import type { StaffService } from '../../modules/staff/service.ts';
import { logAction, type LogActionInput } from '../access/log-action.ts';
import { settleOrderPoints } from '../orders/order-points.ts';
import { readOrderPoints } from '../orders/read-order-points.ts';
import { withWholeOrder } from '../orders/whole-order.ts';
import { closeAttempt } from '../payments/close-attempt.ts';
import { readStateOfNow } from '../place/change-state.ts';
import { readOrderMoney } from '../place/read-order-money.ts';
import { freeChoiceStock } from '../stock/choice-stock.ts';
import {
    cancelOpenFulfillment,
    findOpenFulfillment,
} from './cancel-open-fulfillment.ts';
import { freePlaceAndCoupons } from './free-holds.ts';

const CANCELLED: readonly OrderState[] = [
    OrderState.CancelRequested,
    OrderState.Cancelled,
];

async function hasOpenChange(
    scope: MedusaContainer,
    orderId: string,
): Promise<boolean> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'order_change',
            fields: ['id'],
            filters: {
                order_id: orderId,
                change_type: 'edit',
                status: [
                    OrderChangeStatus.PENDING,
                    OrderChangeStatus.REQUESTED,
                ],
            },
        });
    return data.length > 0;
}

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
    const [member] =
        request.person === null
            ? []
            : await scope
                  .resolve<StaffService>(STAFF_MODULE)
                  .listStaffMembers({ id: request.person }, { take: 1 });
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
        person: member ? actorOf(member) : { kind: ActorKind.System },
        result: ActionResult.Done,
        subject: orderId,
    };
}

const planFreeing = createStep(
    'plan-freeing',
    async ({ orderId }: { orderId: string }, { container }) => {
        const orders = container.resolve<OrdersService>(ORDERS_MODULE);
        const { state } = await readRecord(orders, orderId);
        if (!CANCELLED.includes(state)) {
            throwProblem(
                ProblemCode.NotPossibleNow,
                await readStateOfNow(
                    container,
                    state,
                    await readLastChange(orders, orderId),
                ),
            );
        }
        const [hasChange, hasPlace, line, points, fulfillmentId] =
            await Promise.all([
                hasOpenChange(container, orderId),
                holdsPlace(container, orderId),
                lineOfCancel(container, orderId),
                readOrderPoints(container, orderId, PointsCause.Cancelled),
                findOpenFulfillment(container, orderId),
            ]);
        return new StepResponse({
            fulfillmentId,
            hasChange,
            hasPlace,
            line,
            points,
        });
    },
);

export const freeCancelled = createWorkflow(
    'free-cancelled-order',
    (input: WorkflowData<{ orderId: string }>) => {
        withWholeOrder(input.orderId, () => {
            const order = { orderId: input.orderId };
            const plan = planFreeing(order);
            when(
                'cancelled-order-has-open-change',
                { plan },
                (given) => given.plan.hasChange,
            ).then(() => {
                cancelBeginOrderEditWorkflow.runAsStep({
                    input: { order_id: input.orderId },
                });
            });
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
            cancelOpenFulfillment(input.orderId, plan.fulfillmentId);
        });
        return new WorkflowResponse(input.orderId);
    },
);
