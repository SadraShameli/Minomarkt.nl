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
import { z } from 'zod';

import { readLastChange, StateReason } from '../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { logAction } from '../access/log-action.ts';
import { completeReady, isReadyComplete } from './complete-ready.ts';
import { readLineOfStep } from './log-step.ts';
import { takePickupBack } from './take-pickup-back.ts';
import { type StepOfFulfillment, undoReady } from './undo-ready.ts';

export const StoppedStepKind = {
    PickupBack: 'pickup_back',
    Ready: 'ready',
    ReadyBack: 'ready_back',
} as const;
export type StoppedStepKind =
    (typeof StoppedStepKind)[keyof typeof StoppedStepKind];

export interface StoppedStep extends StepOfFulfillment {
    readonly kind: StoppedStepKind;
}

export const STATES_TO_FINISH: readonly OrderState[] = [
    OrderState.Preparing,
    OrderState.Ready,
];

const Fulfillments = z.array(
    z.object({
        canceled_at: z.unknown(),
        created_at: z.coerce.date(),
        delivered_at: z.coerce.date().nullable(),
        id: z.string(),
    }),
);

async function readOpenFulfillment(scope: MedusaContainer, orderId: string) {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph(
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
    return Fulfillments.parse(data[0]?.fulfillments ?? []).find(
        ({ canceled_at }) => !canceled_at,
    );
}

export async function readStoppedStep(
    scope: MedusaContainer,
    orderId: string,
): Promise<StoppedStep | null> {
    const orders = scope.resolve<OrdersService>(ORDERS_MODULE);
    const [record] = await orders.listOrderRecords(
        { order_id: orderId, state: [...STATES_TO_FINISH] },
        { select: ['id'], take: 1 },
    );
    const last = record ? await readLastChange(orders, orderId) : null;
    if (last === null || last.reason === StateReason.Undone) {
        return null;
    }
    const { changed_at, from_state: from, to_state: to } = last;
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
        const stopped = await readStoppedStep(container, orderId);
        if (stopped !== null) {
            await completeStep(container).run({ input: stopped });
        }
        return new StepResponse(stopped?.kind ?? null);
    },
);
