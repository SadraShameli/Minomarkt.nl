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

import { mapInGroups } from '~/lib/do-each';
import { type StateChangeRow, StateReason } from '~/modules/orders/history';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { findUnlogged } from '~/modules/staff/access/log';

import { logAction } from '../access/log-action.ts';
import { isFromThisShop } from '../messages/mail-start.ts';
import { completeReady, isReadyComplete } from './complete-ready.ts';
import { lineOfStep, readLineOfStep } from './log-step.ts';
import { takePickupBack } from './take-pickup-back.ts';
import { type StepOfFulfillment, undoReady } from './undo-ready.ts';

const StoppedStepKind = {
    Line: 'line',
    PickupBack: 'pickup_back',
    Ready: 'ready',
    ReadyBack: 'ready_back',
} as const;
type StoppedStepKind = (typeof StoppedStepKind)[keyof typeof StoppedStepKind];

export interface StoppedStep extends StepOfFulfillment {
    readonly kind: StoppedStepKind;
}

export const DAYS_TO_LOOK_BACK = 3;

const ORDERS_AT_ONCE = 10;

const STATES_WITH_WORK: ReadonlySet<OrderState> = new Set([
    OrderState.Preparing,
    OrderState.Ready,
]);

const Fulfillments = z.array(
    z.object({
        canceled_at: z.unknown(),
        created_at: z.coerce.date(),
        delivered_at: z.coerce.date().nullable(),
        id: z.string(),
    }),
);

const OrdersWithFulfillments = z.array(
    z.object({ fulfillments: Fulfillments.nullish() }),
);

async function readOpenFulfillment(scope: MedusaContainer, orderId: string) {
    const { data } = await scope.resolve(ContainerRegistrationKeys.QUERY).graph(
        {
            entity: 'order',
            fields: [
                'fulfillments.canceled_at',
                'fulfillments.created_at',
                'fulfillments.delivered_at',
                'fulfillments.id',
            ],
            filters: { id: orderId },
        },
        { throwIfKeyNotFound: true },
    );
    const [order] = OrdersWithFulfillments.parse(data);
    return (order?.fulfillments ?? []).find(
        ({ canceled_at }) => !canceled_at,
    );
}

async function readUnfinished(
    scope: MedusaContainer,
    {
        changed_at,
        from_state: from,
        order_id: orderId,
        to_state: to,
    }: StateChangeRow,
): Promise<StoppedStep | null> {
    if (from === OrderState.Preparing && to === OrderState.Ready) {
        return (await isReadyComplete(scope, orderId))
            ? null
            : { fulfillmentId: null, kind: StoppedStepKind.Ready, orderId };
    }
    const isReadyBack =
        from === OrderState.Ready && to === OrderState.Preparing;
    if (!isReadyBack && from !== OrderState.PickedUp) {
        return null;
    }
    const open = await readOpenFulfillment(scope, orderId);
    const before = isReadyBack ? open?.created_at : open?.delivered_at;
    return open && before && before < changed_at
        ? {
              fulfillmentId: open.id,
              kind: isReadyBack
                  ? StoppedStepKind.ReadyBack
                  : StoppedStepKind.PickupBack,
              orderId,
          }
        : null;
}

async function findWithoutLine(
    scope: MedusaContainer,
    changes: readonly StateChangeRow[],
): Promise<StoppedStep[]> {
    const since = subDays(new Date(), DAYS_TO_LOOK_BACK);
    const lines = changes
        .filter(({ changed_at }) => changed_at >= since)
        .map(lineOfStep)
        .filter((line) => line !== null);
    return (await findUnlogged(scope, lines)).map(({ subject }) => ({
        fulfillmentId: null,
        kind: StoppedStepKind.Line,
        orderId: subject,
    }));
}

export async function findStoppedSteps(
    scope: MedusaContainer,
    orderIds: readonly string[],
): Promise<StoppedStep[]> {
    if (orderIds.length === 0) {
        return [];
    }
    const changes = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderStateChanges(
            { order_id: [...orderIds] },
            { order: { changed_at: 'ASC', id: 'ASC' }, take: null },
        );
    const last = [
        ...new Map(changes.map((change) => [change.order_id, change])).values(),
    ].filter(
        ({ changed_at, created_at, reason }) =>
            reason !== StateReason.Undone &&
            isFromThisShop(created_at, changed_at),
    );
    const unfinished = await mapInGroups(
        last.filter(({ to_state: to }) => STATES_WITH_WORK.has(to)),
        ORDERS_AT_ONCE,
        (change) => readUnfinished(scope, change),
    );
    const found = unfinished.filter((step) => step !== null);
    const known = new Set(found.map(({ orderId }) => orderId));
    return [
        ...found,
        ...(await findWithoutLine(
            scope,
            last.filter((change) => !known.has(change.order_id)),
        )),
    ];
}

const completeStep = createWorkflow(
    'complete-step',
    (input: WorkflowData<StoppedStep>) => {
        const { fulfillmentId, orderId } = input;
        emitEventStep({
            eventName: ShopEvent.OrderChanged,
            data: { orderId },
        });
        logAction(readLineOfStep({ orderId }));
        when(
            'stopped-at-ready',
            { input },
            (given) => given.input.kind === StoppedStepKind.Ready,
        ).then(() => {
            completeReady.runAsStep({ input: { orderId } });
        });
        when(
            'stopped-at-ready-back',
            { input },
            (given) => given.input.kind === StoppedStepKind.ReadyBack,
        ).then(() => {
            undoReady.runAsStep({ input: { fulfillmentId, orderId } });
        });
        when(
            'stopped-at-pickup-back',
            { input },
            (given) => given.input.kind === StoppedStepKind.PickupBack,
        ).then(() => {
            takePickupBack.runAsStep({ input: { fulfillmentId, orderId } });
        });
        return new WorkflowResponse(orderId);
    },
);

export const finishStepStep = createStep(
    { name: 'finish-step', maxRetries: 0 },
    async ({ orderId }: { orderId: string }, { container }) => {
        const [stopped] = await findStoppedSteps(container, [orderId]);
        if (stopped !== undefined) {
            await completeStep(container).run({ input: stopped });
        }
        return new StepResponse(stopped?.kind ?? null);
    },
);
