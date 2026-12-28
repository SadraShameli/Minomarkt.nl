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
    authorizePaymentSessionStep,
    createPaymentSessionsWorkflow,
} from '@medusajs/medusa/core-flows';
import type {
    ChangeWayOfPayingInput,
    PlacedOrder,
} from '@minomarkt/shared/shapes/order';
import { OrderState, WayToPay } from '@minomarkt/shared/values/order';
import { TO_BE_PICKED_UP } from '@minomarkt/shared/values/order-steps';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { readSettings } from '~/modules/system/settings/read';
import { requireWayThatIsOn } from '~/workflows/cart/set-details';
import { withWholeOrder } from '~/workflows/orders/whole-order';
import { readOrderRecord, refuseOrder } from '~/workflows/place/change-state';
import { receiveOrder } from '~/workflows/place/finish-order';
import { CASH_PROVIDER_ID } from '~/workflows/place/payment-session';

import { closeAttempt } from './attempts';
import {
    cancelWaitingSessions,
    findOpenCollection,
    readCollections,
} from './medusa-payments';
import { askMollie } from './settle-payment';
import { startPayment } from './start-payment';
import { takeAgain } from './take-again';
import {
    answerFor,
    hasLostHold,
    isUnpaid,
    requireWelcomeOffer,
} from './unpaid-order';

type ToCashInput = Pick<
    ChangeWayOfPayingInput,
    'actor' | 'channel' | 'orderId'
>;

interface OfOrder {
    readonly orderId: string;
}

const planChange = createStep(
    'plan-change-to-cash',
    async ({ orderId }: ToCashInput, { container }) => {
        const record = await readOrderRecord(container, orderId);
        if (!isUnpaid(record.state)) {
            return refuseOrder(container, record.order_id);
        }
        requireWayThatIsOn(
            { way: WayToPay.Cash },
            await readSettings(SettingGroup.Ordering),
        );
        await requireWelcomeOffer(container, record);
        return new StepResponse({
            hasLostHold: hasLostHold(record, new Date()),
        });
    },
);

const findCollection = createStep(
    'find-collection-for-cash',
    async ({ orderId }: OfOrder, { container }) => {
        const collection = findOpenCollection(
            await readCollections(container, orderId),
        );
        if (collection === null) {
            throw new Error(`Order ${orderId} has no open payment at Medusa.`);
        }
        return new StepResponse(collection.id);
    },
);

const saveWay = createStep(
    'save-way-to-pay',
    async ({ orderId }: OfOrder, { container }) => {
        const { id, way_to_pay: before } = await readOrderRecord(
            container,
            orderId,
        );
        await container
            .resolve<OrdersService>(ORDERS_MODULE)
            .updateOrderRecords({ id, way_to_pay: WayToPay.Cash });
        return new StepResponse(undefined, { id, way_to_pay: before });
    },
    async (before, { container }) => {
        if (before) {
            await container
                .resolve<OrdersService>(ORDERS_MODULE)
                .updateOrderRecords(before);
        }
    },
);

const payInTheShop = createWorkflow(
    'change-way-of-paying',
    (input: WorkflowData<ToCashInput>) => {
        const closed = withWholeOrder(input.orderId, () => {
            const order = { orderId: input.orderId };
            const plan = planChange(input);
            const attempts = closeAttempt(order);
            when(
                'unpaid-order-lost-its-hold',
                { attempts, plan },
                (given) =>
                    given.attempts.paidId === null && given.plan.hasLostHold,
            ).then(() => {
                takeAgain({
                    holdUntil: null,
                    mayGoOver: false,
                    orderId: input.orderId,
                });
            });
            when(
                'order-is-paid-in-the-shop',
                { attempts },
                (given) => given.attempts.paidId === null,
            ).then(() => {
                cancelWaitingSessions(order);
                const session = createPaymentSessionsWorkflow.runAsStep({
                    input: {
                        payment_collection_id: findCollection(order),
                        provider_id: CASH_PROVIDER_ID,
                    },
                });
                authorizePaymentSessionStep({ id: session.id });
                saveWay(order);
                receiveOrder.runAsStep({
                    input: transform({ input, plan }, (given) => ({
                        actor: given.input.actor,
                        channel: given.input.channel,
                        orderId: given.input.orderId,
                        paidAfterHold: given.plan.hasLostHold,
                    })),
                });
            });
            return attempts;
        });
        return new WorkflowResponse(closed);
    },
);

async function changeToCash(
    scope: MedusaContainer,
    { actor, channel, orderId }: ToCashInput,
): Promise<PlacedOrder> {
    await askMollie(scope, orderId);
    const record = await readOrderRecord(scope, orderId);
    if (record.state !== OrderState.Received) {
        const { result } = await payInTheShop(scope).run({
            input: { actor, channel, orderId },
        });
        if (result.paidId !== null) {
            await askMollie(scope, orderId);
        }
    }
    return answerFor(scope, orderId, null);
}

export async function changeWayOfPaying(
    scope: MedusaContainer,
    input: ChangeWayOfPayingInput,
): Promise<PlacedOrder> {
    const { orderId } = input;
    if (input.way === WayToPay.Cash) {
        return changeToCash(scope, input);
    }
    const record = await readOrderRecord(scope, orderId);
    if (
        !TO_BE_PICKED_UP.includes(record.state) ||
        record.way_to_pay !== WayToPay.Cash
    ) {
        return refuseOrder(scope, record.order_id);
    }
    await askMollie(scope, orderId);
    const { actor, cardToken, channel, expectedOpenCents, key, method } = input;
    const { result } = await startPayment(scope).run({
        input: {
            actor,
            cardToken,
            channel,
            expectedOpenCents,
            key,
            method,
            orderId,
        },
    });
    return answerFor(scope, orderId, result.payAddress);
}
