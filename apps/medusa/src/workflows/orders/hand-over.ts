import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    generateEntityId,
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
    markFulfillmentAsDeliveredWorkflow,
    markOrderFulfillmentAsDeliveredWorkflow,
} from '@medusajs/medusa/core-flows';
import { dayOf } from '@minomarkt/shared/dates';
import { ShopEvent } from '@minomarkt/shared/events';
import type { OrderStepInput } from '@minomarkt/shared/shapes/order';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { AmountRowKind, OrderState } from '@minomarkt/shared/values/order';
import { z } from 'zod';

import { readRecord } from '~/modules/orders/history';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { PointsCause } from '~/modules/points/service';
import { SubjectType } from '~/workflows/messages/person-message';
import { queueMessage } from '~/workflows/messages/queue-message';
import { recordCash } from '~/workflows/payments/cash-payment';
import { readOrderRecord, refuseOrder } from '~/workflows/place/change-state';
import {
    type NewAmountRows,
    readLedger,
    rowsToSellAgain,
    writeAmountRows,
} from '~/workflows/place/write-amount-rows';

import {
    afterOpenPayment,
    bookAndRepeat,
    freePlace,
    readActiveBooking,
} from './last-step';
import { readMessageOrderStep } from './order-messages';
import { settlePointsOf } from './read-order-points';
import { finishStaffStep, requireStaffStep } from './staff-step';

interface HandOverOne extends OrderStepInput {
    readonly together: boolean;
}

export const DeliveryWay = {
    Order: 'order',
    OnlyFulfillment: 'only_fulfillment',
    Done: 'done',
} as const;
export type DeliveryWay = (typeof DeliveryWay)[keyof typeof DeliveryWay];

interface HandOverPlan {
    readonly delivery: DeliveryWay;
    readonly fulfillmentId: string;
    readonly rows: NewAmountRows;
}

const OrderToDeliver = z.object({
    fulfillments: z.array(
        z
            .object({
                canceled_at: z.unknown(),
                delivered_at: z.unknown(),
                id: z.string(),
            })
            .nullish(),
    ),
    items: z.array(
        z.object({
            detail: z.object({ delivered_quantity: z.coerce.number() }),
        }),
    ),
});
type OrderToDeliver = z.infer<typeof OrderToDeliver>;

export function chooseDelivery({
    fulfillments,
    items,
}: OrderToDeliver): Pick<HandOverPlan, 'delivery' | 'fulfillmentId'> | null {
    const open = fulfillments.find((one) => one && !one.canceled_at);
    if (!open) {
        return null;
    }
    if (open.delivered_at) {
        return { delivery: DeliveryWay.Done, fulfillmentId: open.id };
    }
    const wasDelivered = items.some(
        ({ detail }) => detail.delivered_quantity > 0,
    );
    return {
        delivery: wasDelivered
            ? DeliveryWay.OnlyFulfillment
            : DeliveryWay.Order,
        fulfillmentId: open.id,
    };
}

export async function requireReadyForToday(
    scope: MedusaContainer,
    orderId: string,
): Promise<void> {
    const [{ state }, booking] = await Promise.all([
        readOrderRecord(scope, orderId),
        readActiveBooking(scope, orderId),
    ]);
    if (state !== OrderState.Ready || booking?.day !== dayOf(new Date())) {
        await refuseOrder(scope, orderId);
    }
}

const checkHandOver = createStep(
    'check-hand-over',
    async ({ together, ...input }: HandOverOne, { container }) => {
        await requireStaffStep(
            container,
            { ...input, to: OrderState.PickedUp },
            async () => {
                if (together) {
                    await requireReadyForToday(container, input.orderId);
                }
            },
        );
        return new StepResponse(input.orderId);
    },
);

const planHandOver = createStep(
    'plan-hand-over',
    async ({ orderId }: HandOverOne, { container }) => {
        const { data } = await container
            .resolve(ContainerRegistrationKeys.QUERY)
            .graph(
                {
                    entity: 'order',
                    fields: [
                        'fulfillments.canceled_at',
                        'fulfillments.delivered_at',
                        'fulfillments.id',
                        'items.detail.delivered_quantity',
                    ],
                    filters: { id: orderId },
                },
                { throwIfKeyNotFound: true },
            );
        const chosen = chooseDelivery(OrderToDeliver.parse(data[0]));
        if (chosen === null) {
            throw new Error(`Order ${orderId} has nothing to hand over.`);
        }
        const plan: HandOverPlan = {
            ...chosen,
            rows: {
                bookedOn: null,
                kind: AmountRowKind.Sale,
                orderId,
                paidAfterHold: false,
                rows: rowsToSellAgain(await readLedger(container, orderId)),
                sourceId: generateEntityId(undefined, 'handover'),
            },
        };
        return new StepResponse(plan);
    },
);

const noteTogether = createStep(
    'note-handed-over-together',
    async ({ orderId, together }: HandOverOne, { container }) => {
        const orders = container.resolve<OrdersService>(ORDERS_MODULE);
        const { handed_over_together: before, id } = await readRecord(
            orders,
            orderId,
        );
        await orders.updateOrderRecords({
            handed_over_together: together,
            id,
        });
        return new StepResponse(id, { before, id });
    },
    async (noted, { container }) => {
        if (noted) {
            await container
                .resolve<OrdersService>(ORDERS_MODULE)
                .updateOrderRecords({
                    handed_over_together: noted.before,
                    id: noted.id,
                });
        }
    },
);

function deliver(orderId: string, plan: WorkflowData<HandOverPlan>): void {
    when(
        'order-is-delivered-first-time',
        { plan },
        (given) => given.plan.delivery === DeliveryWay.Order,
    ).then(() => {
        markOrderFulfillmentAsDeliveredWorkflow.runAsStep({
            input: {
                fulfillmentId: plan.fulfillmentId,
                no_notification: true,
                orderId,
            },
        });
    });
    when(
        'order-was-delivered-before',
        { plan },
        (given) => given.plan.delivery === DeliveryWay.OnlyFulfillment,
    ).then(() => {
        markFulfillmentAsDeliveredWorkflow.runAsStep({
            input: { id: plan.fulfillmentId },
        });
    });
}

const carryOutHandOver = createWorkflow(
    'hand-over-order',
    (input: WorkflowData<HandOverOne>) => {
        const { orderId } = input;
        const plan = planHandOver(input);
        writeAmountRows([plan.rows]);
        deliver(orderId, plan);
        freePlace({ orderId });
        noteTogether(input);
        settlePointsOf({
            cause: PointsCause.PickedUp,
            nextState: OrderState.PickedUp,
            orderId,
        });
        recordCash.runAsStep({ input: { actor: input.actor, orderId } });
        const order = readMessageOrderStep({
            orderId,
            state: OrderState.PickedUp,
        });
        queueMessage(
            transform({ order }, ({ order: given }) => ({
                language: given.shop.language,
                key: `order:${given.orderId}:${MessageKind.OrderFinished}`,
                kind: MessageKind.OrderFinished,
                subject: { type: SubjectType.Order, id: given.orderId },
                values: { order: given.customer },
            })),
        );
        finishStaffStep(input, OrderState.PickedUp, ShopEvent.OrderPickedUp);
        return new WorkflowResponse(orderId);
    },
);

const handOverLocked = createWorkflow(
    'hand-over',
    (input: WorkflowData<HandOverOne>) =>
        new WorkflowResponse(
            afterOpenPayment(
                input,
                () => {
                    checkHandOver(input);
                },
                () => {
                    carryOutHandOver.runAsStep({ input });
                },
            ),
        ),
);

export async function handOverOne(
    scope: MedusaContainer,
    input: HandOverOne,
): Promise<void> {
    await bookAndRepeat(scope, input.orderId, () =>
        handOverLocked(scope).run({ input }),
    );
}

export async function handOver(
    scope: MedusaContainer,
    input: OrderStepInput,
): Promise<void> {
    await handOverOne(scope, { ...input, together: false });
}
