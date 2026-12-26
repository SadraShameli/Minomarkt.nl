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
import { ProblemCode, type ShopProblem } from '@minomarkt/shared/problems';
import type {
    HandOverInput,
    OrderStepInput,
} from '@minomarkt/shared/shapes/order';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { AmountRowKind, OrderState } from '@minomarkt/shared/values/order';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { captureException } from '@sentry/bun';
import { z } from 'zod';

import { readProblem, throwProblem } from '../../lib/problem.ts';
import {
    readLastChange,
    readRecord,
} from '../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { PointsCause } from '../../modules/points/service.ts';
import { writeLog } from '../../modules/staff/access/log.ts';
import { SubjectType } from '../messages/person-message.ts';
import { queueMessage } from '../messages/queue-message.ts';
import { readStateOfNow } from '../place/change-state.ts';
import { rowsToSellAgain } from '../place/sell-again.ts';
import {
    type NewAmountRows,
    readLedger,
    writeAmountRows,
} from '../place/write-amount-rows.ts';
import {
    afterOpenPayment,
    bookAndRepeat,
    freePlace,
    readActiveBooking,
} from './last-step.ts';
import { readMessageOrderStep } from './order-messages.ts';
import { settleOrderPoints } from './order-points.ts';
import { readOrderPoints } from './read-order-points.ts';
import { recordCash } from './record-cash.ts';
import {
    finishStaffStep,
    orRefuse,
    requireStaffStep,
} from './staff-step.ts';

export interface HandOverOne extends OrderStepInput {
    readonly together: boolean;
}

export interface HandedOver {
    readonly isDone: boolean;
    readonly orderId: string;
    readonly problem: ShopProblem | null;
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
        z.object({
            canceled_at: z.unknown(),
            delivered_at: z.unknown(),
            id: z.string(),
        }),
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
    const open = fulfillments.find(({ canceled_at }) => !canceled_at);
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
    const orders = scope.resolve<OrdersService>(ORDERS_MODULE);
    const { state } = await readRecord(orders, orderId);
    const booking = await readActiveBooking(scope, orderId);
    if (state !== OrderState.Ready || booking?.day !== dayOf(new Date())) {
        throwProblem(
            ProblemCode.NotPossibleNow,
            await readStateOfNow(
                scope,
                state,
                await readLastChange(orders, orderId),
            ),
        );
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

const readPointsOfPickup = createStep(
    'read-points-of-pickup',
    async ({ orderId }: { orderId: string }, { container }) =>
        new StepResponse(
            await readOrderPoints(
                container,
                orderId,
                PointsCause.PickedUp,
                OrderState.PickedUp,
            ),
        ),
);

function deliver(
    orderId: WorkflowData<string>,
    plan: WorkflowData<HandOverPlan>,
): void {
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
        settleOrderPoints(readPointsOfPickup({ orderId }));
        recordCash.runAsStep({ input: { actor: input.actor, orderId } });
        const order = readMessageOrderStep({
            orderId,
            state: OrderState.PickedUp,
        });
        queueMessage(
            transform({ order }, ({ order: { customer, orderId: id } }) => ({
                key: `order:${id}:${MessageKind.OrderFinished}`,
                kind: MessageKind.OrderFinished,
                subject: { type: SubjectType.Order, id },
                values: { order: customer },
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

async function handOverOne(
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

async function tryHandOver(
    scope: MedusaContainer,
    input: HandOverOne,
): Promise<HandedOver> {
    const { orderId } = input;
    try {
        await handOverOne(scope, input);
        return { isDone: true, orderId, problem: null };
    } catch (error) {
        const problem = readProblem(error);
        if (problem === null) {
            captureException(
                new Error('One of several orders was not handed over', {
                    cause: error,
                }),
            );
        }
        return { isDone: false, orderId, problem };
    }
}

export async function handOverTogether(
    scope: MedusaContainer,
    { actor, channel, key, orders }: HandOverInput,
): Promise<HandedOver[]> {
    return orRefuse(
        scope,
        {
            action: StaffAction.OrderHandOverMany,
            actor,
            channel,
            subject: null,
        },
        async () => {
            const answers: HandedOver[] = [];
            for (const order of orders) {
                answers.push(
                    await tryHandOver(scope, {
                        ...order,
                        actor,
                        channel,
                        key: `${key}:${order.orderId}`,
                        together: true,
                    }),
                );
            }
            await writeLog(scope, {
                action: StaffAction.OrderHandOverMany,
                channel,
                details: {
                    orders: answers
                        .filter(({ isDone }) => isDone)
                        .map(({ orderId }) => orderId),
                    skipped: answers
                        .filter(({ isDone }) => !isDone)
                        .map(({ orderId }) => orderId),
                },
                key,
                person: actor,
                result: ActionResult.Done,
                subject: null,
            });
            return answers;
        },
    );
}
