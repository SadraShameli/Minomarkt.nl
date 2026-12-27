import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { addMinutes } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Moment } from '@minomarkt/shared/shapes/basics';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { captureException } from '@sentry/bun';
import { z } from 'zod';

import { comingOpening } from '~/modules/system/settings/coming-opening';

import { withCartLock } from '../../lib/locks.ts';
import { throwProblem } from '../../lib/problem.ts';
import { readLastChange } from '../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import {
    putOrderPassBack,
    useOrderPass,
} from '../../modules/system/order-pass.ts';
import { readSettings } from '../../modules/system/settings/read.ts';
import { StoredNotes } from '../cart/read-cart.ts';
import { raiseAlert } from '../messages/raise-alert.ts';
import { takeAgain } from '../payments/take-again.ts';
import { reportDishStock } from '../stock/dish-stock.ts';
import {
    orderReceived,
    type OrderReceivedInput,
    orderWaiting,
} from './order-received.ts';
import { Placing } from './placing.ts';
import { type NewLineAmounts, saveLineAmounts } from './save-line-amounts.ts';
import { type NewOrderRecord, saveOrderRecord } from './save-order-record.ts';

const NOTHING = '';

export interface FinishOrderInput {
    readonly cartId: string;
    readonly orderId: string;
    readonly isRepair: boolean;
    readonly orderPass: string | null;
}

interface OrderToFinish {
    readonly holdUntil: Moment | null;
    readonly lines: NewLineAmounts;
    readonly record: NewOrderRecord;
    readonly totalCents: number;
    readonly who: Pick<OrderReceivedInput, 'actor' | 'channel' | 'orderId'>;
}

interface FinishPlan {
    readonly order: OrderToFinish | null;
}

const StoredOrder = z.object({
    display_id: z.number(),
    created_at: z.coerce.date(),
    email: z.string().nullable(),
    metadata: z.object({ placing: Placing, shop: StoredNotes }),
    shipping_address: z.object({ phone: z.string().nullable() }),
    items: z.array(
        z.object({
            id: z.string(),
            metadata: z.object({ position: z.number().optional() }).nullable(),
        }),
    ),
});

async function planOrder(
    scope: MedusaContainer,
    orderId: string,
): Promise<OrderToFinish> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph(
            {
                entity: 'order',
                fields: [
                    'display_id',
                    'created_at',
                    'email',
                    'metadata',
                    'shipping_address.phone',
                    'items.id',
                    'items.metadata',
                ],
                filters: { id: orderId },
            },
            { throwIfKeyNotFound: true },
        );
    const order = StoredOrder.parse(data[0]);
    const { placing, shop: notes } = order.metadata;
    const { holdMinutes } = await readSettings(SettingGroup.Pickup);
    const holdUntil = placing.paysOnline
        ? addMinutes(new Date(), holdMinutes).toISOString()
        : null;
    return {
        holdUntil,
        lines: {
            orderId,
            lines: placing.lines.map(({ amounts, position, ...ordered }) => {
                const line = order.items.find(
                    ({ metadata }) => metadata?.position === position,
                );
                if (line === undefined) {
                    throw new Error(`Order ${orderId} misses a line.`);
                }
                return {
                    ...ordered,
                    amounts: { ...amounts, lineId: line.id },
                };
            }),
        },
        record: {
            orderId,
            visibleNumber: order.display_id,
            wayToPay: placing.way,
            channel: placing.channel,
            contact: {
                email: order.email,
                phone: order.shipping_address.phone ?? '',
            },
            origin: placing.origin,
            measuring: placing.measuring,
            holdUntil,
            placedAt: order.created_at.toISOString(),
            preorderDay: placing.preorderDay,
            reviewNoticeShown: notes.reviewNoticeShown,
            reviewRefused: notes.reviewRefused,
            pickupConfirmed: notes.pickupConfirmed,
            wantsAccount: false,
            note: notes.note,
        },
        totalCents: placing.totalCents,
        who: { actor: placing.actor, channel: placing.channel, orderId },
    };
}

const planFinish = createStep(
    'plan-finish',
    async ({ orderId }: FinishOrderInput, { container }) => {
        const last = await readLastChange(
            container.resolve<OrdersService>(ORDERS_MODULE),
            orderId,
        );
        return new StepResponse<FinishPlan>({
            order: last === null ? await planOrder(container, orderId) : null,
        });
    },
);

const useOrderPassStep = createStep(
    'use-order-pass',
    async ({ orderPass }: FinishOrderInput, { container }) => {
        const pass =
            orderPass === null
                ? null
                : await useOrderPass(container, orderPass);
        if (pass === null) {
            const ordering = await readSettings(SettingGroup.Ordering);
            return throwProblem(ProblemCode.OrderingOff, {
                reopensAt: comingOpening(ordering),
            });
        }
        return new StepResponse(undefined, pass);
    },
    async (pass, { container }) => {
        if (pass) {
            await putOrderPassBack(container, pass);
        }
    },
);

const emptyNotes = createStep(
    'empty-notes-of-order',
    async ({ cartId, orderId }: FinishOrderInput, { container }) => {
        try {
            await container
                .resolve(Modules.CART)
                .updateCarts(cartId, { metadata: { placing: NOTHING } });
            await container
                .resolve(Modules.ORDER)
                .updateOrders(orderId, { metadata: null });
        } catch (cause) {
            captureException(
                new Error('The notes of an order were not emptied', { cause }),
            );
        }
        return new StepResponse(undefined);
    },
);

function given(plan: FinishPlan): OrderToFinish {
    if (plan.order === null) {
        throw new Error('This order is finished already.');
    }
    return plan.order;
}

export const receiveOrder = createWorkflow(
    'receive-order',
    (input: WorkflowData<OrderReceivedInput>) => {
        orderReceived(input);
        return new WorkflowResponse(input.orderId);
    },
);

export const finishOrder = createWorkflow(
    'finish-order',
    (input: WorkflowData<FinishOrderInput>) => {
        const plan = planFinish(input);
        const taken = when(
            'order-is-not-finished',
            { plan },
            (data) => data.plan.order !== null,
        ).then(() => {
            saveOrderRecord(
                transform({ plan }, (data) => given(data.plan).record),
            );
            saveLineAmounts(
                transform({ plan }, (data) => given(data.plan).lines),
            );
            const again = takeAgain(
                transform({ input, plan }, (data) => ({
                    orderId: data.input.orderId,
                    holdUntil: given(data.plan).holdUntil,
                    mayGoOver: data.input.isRepair,
                })),
            );
            reportDishStock({ orderId: input.orderId });
            return again;
        });
        when(
            'order-is-too-late',
            { taken },
            (data) => data.taken != null && data.taken.late !== null,
        ).then(() => {
            raiseAlert(
                AlertKind.LatePayment,
                transform({ input }, (data) => ({
                    type: 'order',
                    id: data.input.orderId,
                })),
                transform({ plan, taken }, (data) => ({
                    orderId: data.taken?.orderId,
                    number: data.taken?.orderNumber,
                    amountCents: given(data.plan).totalCents,
                    late: data.taken?.late,
                })),
            );
        });
        when(
            'order-needs-a-pass',
            { input, plan },
            (data) => data.plan.order !== null && data.input.orderPass !== null,
        ).then(() => {
            useOrderPassStep(input);
        });
        when(
            'order-waits-for-payment',
            { plan },
            (data) =>
                data.plan.order !== null && data.plan.order.holdUntil !== null,
        ).then(() => {
            orderWaiting(
                transform({ plan }, (data) => {
                    const { holdUntil, who } = given(data.plan);
                    return { ...who, holdUntil: holdUntil ?? new Date() };
                }),
            );
        });
        when(
            'order-is-received',
            { plan },
            (data) =>
                data.plan.order !== null && data.plan.order.holdUntil === null,
        ).then(() => {
            receiveOrder.runAsStep({
                input: transform({ plan }, (data) => ({
                    ...given(data.plan).who,
                    paidAfterHold: false,
                })),
            });
        });
        emptyNotes(input);
        return new WorkflowResponse(input.orderId);
    },
);

export const repairOrder = createWorkflow(
    'repair-order',
    (input: WorkflowData<Pick<FinishOrderInput, 'cartId' | 'orderId'>>) => {
        withCartLock(input.cartId, () => {
            finishOrder.runAsStep({
                input: transform({ input }, (data) => ({
                    ...data.input,
                    isRepair: true,
                    orderPass: null,
                })),
            });
        });
        return new WorkflowResponse(input.orderId);
    },
);
