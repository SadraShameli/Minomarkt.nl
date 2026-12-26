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
import {
    completeCartWorkflow,
    refreshCartItemsWorkflow,
} from '@medusajs/medusa/core-flows';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { PlacedOrder } from '@minomarkt/shared/shapes/order';
import { OrderState, PaymentState } from '@minomarkt/shared/values/order';
import { ActorKind } from '@minomarkt/shared/values/people';

import { withCartLock } from '../../lib/locks.ts';
import { throwProblem } from '../../lib/problem.ts';
import { readLastChange } from '../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { PAYMENTS_MODULE } from '../../modules/payments/index.ts';
import type { PaymentsService } from '../../modules/payments/service.ts';
import { changeNotes, type NotesChange } from '../cart/write-notes.ts';
import { findOrderOfCart, type StartOfOrder } from '../hooks/complete-cart.ts';
import { orderAddresses } from '../orders/order-messages.ts';
import {
    checkBeforeOrder,
    checkTotal,
    type OrderCartInput,
} from './check-before-order.ts';
import { finishOrder } from './finish-order.ts';
import { openPaymentSession } from './payment-session.ts';
import { savePlacing } from './placing.ts';

export interface OrderOfCart extends PlacedOrder {
    readonly mustStartPayment: boolean;
}

const OPEN_STATES: readonly PaymentState[] = [
    PaymentState.Open,
    PaymentState.Pending,
];

export async function readOrderOfCart(
    scope: MedusaContainer,
    cartId: string,
): Promise<OrderOfCart | null> {
    const orderId = await findOrderOfCart(scope, cartId);
    if (orderId === null) {
        return null;
    }
    const orders = scope.resolve<OrdersService>(ORDERS_MODULE);
    const [record] = await orders.listOrderRecords(
        { order_id: orderId },
        { take: 1 },
    );
    if (!record || (await readLastChange(orders, orderId)) === null) {
        return throwProblem(ProblemCode.Busy, {});
    }
    const attempts = await scope
        .resolve<PaymentsService>(PAYMENTS_MODULE)
        .listMolliePayments(
            { order_id: orderId },
            { order: { attempt: 'DESC' } },
        );
    const isWaiting = record.state === OrderState.WaitingForPayment;
    const open = attempts.find(({ state }) => OPEN_STATES.includes(state));
    const number = String(record.visible_number);
    return {
        orderId,
        number,
        address: orderAddresses(number, record.access_key).address,
        payAddress: isWaiting ? (open?.pay_address ?? null) : null,
        mustStartPayment: isWaiting && attempts.length === 0,
    };
}

const findPlacedOrder = createStep(
    'find-placed-order',
    async ({ cartId }: { cartId: string }, { container }) =>
        new StepResponse({
            isNew: (await readOrderOfCart(container, cartId)) === null,
        }),
);

const saveChosenNotes = createStep(
    'save-chosen-notes',
    async (change: NotesChange, { container }) =>
        new StepResponse(undefined, await changeNotes(container, change)),
    async (before, { container }) => {
        if (before) {
            await changeNotes(container, before);
        }
    },
);

const readPlacedOrder = createStep(
    'read-placed-order',
    async ({ cartId }: { cartId: string }, { container }) => {
        const order = await readOrderOfCart(container, cartId);
        if (order === null) {
            throw new Error(`Cart ${cartId} did not become an order.`);
        }
        return new StepResponse(order);
    },
);

export const orderCart = createWorkflow(
    'order-cart',
    (input: WorkflowData<OrderCartInput>) => {
        const checked = checkBeforeOrder(input);
        saveChosenNotes(
            transform({ input }, ({ input: { cartId, ...order } }) => ({
                cartId,
                notes: {
                    method: order.method,
                    pickup: order.pickup,
                    pickupConfirmed: order.pickupConfirmed,
                    way: order.way,
                },
            })),
        );
        refreshCartItemsWorkflow.runAsStep({
            input: { cart_id: input.cartId, force_refresh: true },
        });
        const placing = checkTotal({ checked, input });
        savePlacing({ cartId: input.cartId, placing });
        openPaymentSession(
            transform({ input, placing }, (data) => ({
                cartId: data.input.cartId,
                paysOnline: data.placing.paysOnline,
            })),
        );
        const order = completeCartWorkflow.runAsStep({
            input: transform({ input }, ({ input: given }): StartOfOrder => ({
                id: given.cartId,
                over_the_limit_by:
                    given.overTheLimit && given.actor.kind === ActorKind.Staff
                        ? given.actor.staffId
                        : null,
            })),
        });
        finishOrder.runAsStep({
            input: transform({ checked, input, order }, (data) => ({
                cartId: data.input.cartId,
                orderId: data.order.id,
                isRepair: false,
                orderPass: data.checked.needsPass
                    ? data.input.orderPass
                    : null,
            })),
        });
        return new WorkflowResponse(order.id);
    },
);

export const placeOrder = createWorkflow(
    'place-order',
    (input: WorkflowData<OrderCartInput>) => {
        const order = withCartLock(input.cartId, () => {
            const found = findPlacedOrder({ cartId: input.cartId });
            when(
                'cart-has-no-order',
                { found },
                (data) => data.found.isNew,
            ).then(() => {
                orderCart.runAsStep({ input });
            });
            return readPlacedOrder({ cartId: input.cartId });
        });
        return new WorkflowResponse(order);
    },
);
