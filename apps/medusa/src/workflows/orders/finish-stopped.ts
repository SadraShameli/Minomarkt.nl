import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    when,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { emitEventStep } from '@medusajs/medusa/core-flows';
import { captureError } from '@minomarkt/observability/logger';
import { ShopEvent } from '@minomarkt/shared/events';
import { OrderState } from '@minomarkt/shared/values/order';
import { z } from 'zod';

import type { StateChangeRow } from '~/modules/orders/history';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';

import { isFromThisShop } from '../messages/mail-start.ts';
import { readReservations } from '../stock/dish-stock.ts';
import {
    completeReady,
    linesToFulfil,
    OrderedPieces,
} from './complete-ready.ts';
import { finishContact } from './follow-contact.ts';
import { finishLastMove } from './follow-move.ts';
import { takePickupBack } from './take-pickup-back.ts';
import { undoReady } from './undo-ready.ts';

const HalfStep = {
    PickupBack: 'pickup_back',
    Ready: 'ready',
    ReadyBack: 'ready_back',
} as const;
type HalfStep = (typeof HalfStep)[keyof typeof HalfStep];

const BEFORE_READY: ReadonlySet<OrderState> = new Set([
    OrderState.Received,
    OrderState.Preparing,
]);

const FulfilledOrders = z.array(
    z.object({
        fulfillments: z
            .array(
                z
                    .object({
                        canceled_at: z.unknown(),
                        created_at: z.coerce.date(),
                        delivered_at: z.coerce.date().nullable(),
                    })
                    .nullish(),
            )
            .nullish(),
        id: z.string(),
        items: OrderedPieces.nullish(),
    }),
);

type FulfilledOrder = z.infer<typeof FulfilledOrders>[number];

interface JudgedChange {
    readonly change: StateChangeRow;
    readonly isCancelling: boolean;
}

function halfStepOf(
    { changed_at: changedAt, to_state: state }: StateChangeRow,
    { fulfillments, items }: FulfilledOrder,
    heldLines: ReadonlySet<string>,
): HalfStep | null {
    const open = fulfillments?.find((one) => one && !one.canceled_at);
    if (BEFORE_READY.has(state)) {
        return open && open.created_at < changedAt ? HalfStep.ReadyBack : null;
    }
    if (open?.delivered_at && open.delivered_at < changedAt) {
        return HalfStep.PickupBack;
    }
    const lines = items ?? [];
    const isWhole =
        lines.every(({ quantity }) => quantity === 0) ||
        (Boolean(open) &&
            linesToFulfil(lines).length === 0 &&
            !lines.some(({ id }) => heldLines.has(id)));
    return isWhole ? null : HalfStep.Ready;
}

function toJudge(
    changes: readonly StateChangeRow[],
): Map<string, JudgedChange> {
    const judged = [...Map.groupBy(changes, (one) => one.order_id)].flatMap(
        ([orderId, ofOrder]) => {
            const isCancelling =
                ofOrder.at(-1)?.to_state === OrderState.CancelRequested;
            const change = ofOrder.at(isCancelling ? -2 : -1);
            return change &&
                (BEFORE_READY.has(change.to_state) ||
                    change.to_state === OrderState.Ready) &&
                isFromThisShop(change.created_at, change.changed_at)
                ? [[orderId, { change, isCancelling }] as const]
                : [];
        },
    );
    return new Map(judged);
}

export async function findHalfSteps(
    scope: MedusaContainer,
    all: readonly StateChangeRow[],
): Promise<Map<string, HalfStep>> {
    const changes = toJudge(all);
    if (changes.size === 0) {
        return new Map();
    }
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'order',
            fields: [
                'fulfillments.canceled_at',
                'fulfillments.created_at',
                'fulfillments.delivered_at',
                'id',
                'items.detail.fulfilled_quantity',
                'items.id',
                'items.quantity',
            ],
            filters: { id: [...changes.keys()] },
        });
    const orders = FulfilledOrders.parse(data);
    const held = await readReservations(
        scope,
        orders.flatMap(({ items }) =>
            (items ?? []).map(({ id }) => ({ lineId: id })),
        ),
    );
    const heldLines = new Set(held.map(({ lineId }) => lineId));
    return new Map(
        orders.flatMap((order) => {
            const judged = changes.get(order.id);
            const half = judged && halfStepOf(judged.change, order, heldLines);
            const isLeft =
                half && (!judged.isCancelling || half === HalfStep.PickupBack);
            return isLeft ? [[order.id, half] as const] : [];
        }),
    );
}

export function readChanges(
    scope: MedusaContainer,
    orderIds: string[],
): Promise<StateChangeRow[]> {
    return scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderStateChanges(
            { order_id: orderIds },
            { order: { changed_at: 'ASC', id: 'ASC' }, take: null },
        );
}

const completeHalfStep = createWorkflow(
    'complete-half-step',
    (input: WorkflowData<{ orderId: string; step: HalfStep }>) => {
        const order = { orderId: input.orderId };
        when(
            'stopped-at-ready',
            { input },
            (given) => given.input.step === HalfStep.Ready,
        ).then(() => {
            completeReady.runAsStep({ input: order });
        });
        when(
            'stopped-at-ready-back',
            { input },
            (given) => given.input.step === HalfStep.ReadyBack,
        ).then(() => {
            undoReady.runAsStep({ input: order });
        });
        when(
            'stopped-at-pickup-back',
            { input },
            (given) => given.input.step === HalfStep.PickupBack,
        ).then(() => {
            takePickupBack.runAsStep({ input: order });
        });
        emitEventStep({ eventName: ShopEvent.OrderChanged, data: order });
        return new WorkflowResponse(input.orderId);
    },
);

async function finishOrPass(
    orderId: string,
    mayPass: boolean,
    finish: () => Promise<unknown>,
): Promise<void> {
    try {
        await finish();
    } catch (error) {
        if (!mayPass) {
            throw error;
        }
        captureError(
            new Error('A half step of an order was not finished', {
                cause: error,
            }),
            { fields: { orderId }, tag: 'orders' },
        );
    }
}

export const finishStoppedStep = createStep(
    { name: 'finish-stopped', maxRetries: 0 },
    async (
        { moneyFirst, orderId }: { moneyFirst: boolean; orderId: string },
        { container },
    ) => {
        const half = await findHalfSteps(
            container,
            await readChanges(container, [orderId]),
        );
        const step = half.get(orderId);
        if (step !== undefined) {
            await finishOrPass(
                orderId,
                moneyFirst && step !== HalfStep.PickupBack,
                () =>
                    completeHalfStep(container).run({
                        input: { orderId, step },
                    }),
            );
        }
        await finishOrPass(orderId, moneyFirst, () =>
            finishLastMove(container, orderId),
        );
        await finishOrPass(orderId, moneyFirst, () =>
            finishContact(container, orderId),
        );
        return new StepResponse(step ?? null);
    },
);
