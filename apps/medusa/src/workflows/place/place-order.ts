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
import {
    OrderState,
    PaymentState,
    PayMethod,
} from '@minomarkt/shared/values/order';
import { ActorKind } from '@minomarkt/shared/values/people';

import { withCartLock } from '~/lib/locks';
import { throwProblem } from '~/lib/problem';
import { readLastChange } from '~/modules/orders/history';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { PAYMENTS_MODULE } from '~/modules/payments/index';
import type { PaymentsService } from '~/modules/payments/service';
import { findOrderOfCart } from '~/workflows/cart/read-cart';
import { writeNotes } from '~/workflows/cart/write-notes';
import type { StartOfOrder } from '~/workflows/hooks/complete-cart';
import { orderAddresses } from '~/workflows/orders/order-addresses';
import { nameShortStock } from '~/workflows/stock/name-short-stock';

import {
    checkBeforeOrder,
    checkTotal,
    type OrderCartInput,
} from './check-before-order';
import { finishOrder } from './finish-order';
import { openPaymentSession } from './payment-session';
import { savePlacing } from './placing';
import { saveShownWords } from './save-shown-words';

export interface OrderOfCart extends PlacedOrder {
    readonly mustStartPayment: boolean;
}

const OPEN_STATES: ReadonlySet<PaymentState> = new Set([
    PaymentState.Open,
    PaymentState.Pending,
]);

type OrderChoice = Pick<OrderCartInput, 'cartId' | 'method'>;

async function readOrderOfCart(
    scope: MedusaContainer,
    { cartId, method: chosen }: OrderChoice,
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
    const open = attempts.find(
        ({ method, state }) =>
            OPEN_STATES.has(state) &&
            method === chosen &&
            method !== PayMethod.CreditCard,
    );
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
    async (choice: OrderChoice, { container }) =>
        new StepResponse({
            isNew: (await readOrderOfCart(container, choice)) === null,
        }),
);

const readPlacedOrder = createStep(
    'read-placed-order',
    async (choice: OrderChoice, { container }) => {
        const order = await readOrderOfCart(container, choice);
        if (order === null) {
            throw new Error(`Cart ${choice.cartId} did not become an order.`);
        }
        return new StepResponse(order);
    },
);

const orderCart = createWorkflow(
    'order-cart',
    (input: WorkflowData<OrderCartInput>) => {
        const checked = checkBeforeOrder(input);
        writeNotes(
            transform({ input }, ({ input: { cartId, ...order } }) => ({
                cartId,
                notes: {
                    language: order.language,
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
        saveShownWords({ cartId: input.cartId, language: input.language });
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
                orderPass: data.checked.needsPass ? data.input.orderPass : null,
            })),
        });
        return new WorkflowResponse(order.id);
    },
);

const placeOrderOnce = createWorkflow(
    'place-order',
    (input: WorkflowData<OrderCartInput>) => {
        const order = withCartLock(input.cartId, () => {
            const choice = { cartId: input.cartId, method: input.method };
            const found = findPlacedOrder(choice);
            when(
                'cart-has-no-order',
                { found },
                (data) => data.found.isNew,
            ).then(() => {
                orderCart.runAsStep({ input });
            });
            return readPlacedOrder(choice);
        });
        return new WorkflowResponse(order);
    },
);

export function placeOrder(
    scope: MedusaContainer,
    input: OrderCartInput,
): Promise<OrderOfCart> {
    return nameShortStock(scope, async () => {
        const { result } = await placeOrderOnce(scope).run({ input });
        return result;
    });
}
