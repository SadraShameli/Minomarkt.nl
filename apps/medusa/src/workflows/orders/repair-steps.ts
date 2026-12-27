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
import { ShopEvent } from '@minomarkt/shared/events';
import { OrderState } from '@minomarkt/shared/values/order';
import { subDays } from 'date-fns';
import { z } from 'zod';

import { doEach } from '~/lib/do-each';
import { type StateChangeRow, StateReason } from '~/modules/orders/history';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { findUnlogged, writeLog } from '~/modules/staff/access/log';

import { isFromThisShop } from '../messages/mail-start.ts';
import { readReservations } from '../stock/dish-stock.ts';
import {
    completeReady,
    linesToFulfil,
    OrderedPieces,
} from './complete-ready.ts';
import { DAYS_TO_LOOK_BACK } from './follow-move.ts';
import { entryOfStep, lineOfStep } from './log-step.ts';
import { takePickupBack } from './take-pickup-back.ts';
import { undoReady } from './undo-ready.ts';
import { withWholeOrder } from './whole-order.ts';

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

async function findHalfSteps(
    scope: MedusaContainer,
    lastChanges: readonly StateChangeRow[],
): Promise<Map<string, HalfStep>> {
    const changes = new Map(
        lastChanges
            .filter(
                ({ to_state: state }) =>
                    BEFORE_READY.has(state) || state === OrderState.Ready,
            )
            .map((change) => [change.order_id, change]),
    );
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
            const change = changes.get(order.id);
            const half = change && halfStepOf(change, order, heldLines);
            return half ? [[order.id, half] as const] : [];
        }),
    );
}

function lastOf(changes: readonly StateChangeRow[]): StateChangeRow[] {
    return [
        ...new Map(changes.map((change) => [change.order_id, change])).values(),
    ].filter(({ changed_at, created_at }) =>
        isFromThisShop(created_at, changed_at),
    );
}

function readChanges(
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

const finishHalfStep = createStep(
    { name: 'finish-half-step', maxRetries: 0 },
    async ({ orderId }: { orderId: string }, { container }) => {
        const changes = await readChanges(container, [orderId]);
        const half = await findHalfSteps(container, lastOf(changes));
        const step = half.get(orderId);
        if (step !== undefined) {
            await completeHalfStep(container).run({ input: { orderId, step } });
        }
        return new StepResponse(step ?? null);
    },
);

export function withWholeStep<Result>(
    orderId: string,
    steps: () => Result,
): Result {
    return withWholeOrder(orderId, () => {
        finishHalfStep({ orderId });
        return steps();
    });
}

const repairStep = createWorkflow(
    'repair-step',
    (input: WorkflowData<{ orderId: string }>) =>
        new WorkflowResponse(withWholeStep(input.orderId, () => input.orderId)),
);

async function writeMissingLines(
    scope: MedusaContainer,
    changes: readonly StateChangeRow[],
    since: Date,
): Promise<number> {
    const taken = [...Map.groupBy(changes, (change) => change.order_id)]
        .flatMap(([, ofOrder]) =>
            ofOrder.filter(
                ({ reason }, place) =>
                    reason !== StateReason.Undone &&
                    ofOrder[place + 1]?.reason !== StateReason.Undone,
            ),
        )
        .filter(
            ({ changed_at, created_at }) =>
                changed_at >= since && isFromThisShop(created_at, changed_at),
        );
    const lines = taken.flatMap((change) => {
        const line = lineOfStep(change);
        return line === null ? [] : [{ ...line, change }];
    });
    return doEach(await findUnlogged(scope, lines), async ({ change }) =>
        writeLog(scope, await entryOfStep(scope, change)),
    );
}

export async function repairSteps(
    scope: MedusaContainer,
    settled: Date,
): Promise<number> {
    const since = subDays(new Date(), DAYS_TO_LOOK_BACK);
    const records = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords(
            { updated_at: { $gte: since, $lte: settled } },
            { select: ['id', 'order_id'], take: null },
        );
    if (records.length === 0) {
        return 0;
    }
    const changes = await readChanges(
        scope,
        records.map((record) => record.order_id),
    );
    const written = await writeMissingLines(scope, changes, since);
    const half = await findHalfSteps(scope, lastOf(changes));
    const repaired = await doEach([...half.keys()], (orderId) =>
        repairStep(scope).run({ input: { orderId } }),
    );
    return written + repaired;
}
