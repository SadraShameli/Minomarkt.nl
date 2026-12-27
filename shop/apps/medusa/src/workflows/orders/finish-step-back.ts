import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { emitEventStep } from '@medusajs/medusa/core-flows';
import { ShopEvent } from '@minomarkt/shared/events';
import { OrderState } from '@minomarkt/shared/values/order';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import {
    readLastChange,
    type StateChangeRow,
    StateReason,
} from '../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { logAction, type LogActionInput } from '../access/log-action.ts';
import { readActorOfChange } from '../place/change-state.ts';
import { findOpenFulfillment } from '../refunds/cancel-open-fulfillment.ts';
import { type ReadyToUndo, undoReady } from './undo-ready.ts';

async function lineOfStepBack(
    scope: MedusaContainer,
    change: StateChangeRow,
): Promise<LogActionInput> {
    return {
        action: StaffAction.OrderCorrectStep,
        channel: change.channel,
        details: {
            from: change.from_state ?? undefined,
            to: change.to_state,
        },
        key: `step-back:${change.id}`,
        person: await readActorOfChange(scope, change),
        result: ActionResult.Done,
        subject: change.order_id,
    };
}

export const readLineOfStepBack = createStep(
    'read-line-of-step-back',
    async ({ orderId }: { orderId: string }, { container }) => {
        const change = await readLastChange(
            container.resolve<OrdersService>(ORDERS_MODULE),
            orderId,
        );
        if (change === null) {
            throw new Error(`Order ${orderId} has no step to log.`);
        }
        return new StepResponse(await lineOfStepBack(container, change));
    },
);

export async function readStoppedStepBack(
    scope: MedusaContainer,
    orderId: string,
): Promise<ReadyToUndo | null> {
    const orders = scope.resolve<OrdersService>(ORDERS_MODULE);
    const [preparing] = await orders.listOrderRecords(
        { order_id: orderId, state: OrderState.Preparing },
        { select: ['id'], take: 1 },
    );
    const last = preparing ? await readLastChange(orders, orderId) : null;
    if (
        last?.from_state !== OrderState.Ready ||
        last.reason === StateReason.Undone
    ) {
        return null;
    }
    const fulfillmentId = await findOpenFulfillment(
        scope,
        orderId,
        new Date(last.changed_at),
    );
    return fulfillmentId === null ? null : { fulfillmentId, orderId };
}

const completeStepBack = createWorkflow(
    'complete-step-back',
    (input: WorkflowData<ReadyToUndo>) => {
        emitEventStep({
            eventName: ShopEvent.OrderChanged,
            data: { orderId: input.orderId },
        });
        logAction(readLineOfStepBack({ orderId: input.orderId }));
        undoReady.runAsStep({ input });
        return new WorkflowResponse(input.orderId);
    },
);

export const finishStepBackStep = createStep(
    { name: 'finish-step-back', maxRetries: 0 },
    async ({ orderId }: { orderId: string }, { container }) => {
        const stopped = await readStoppedStepBack(container, orderId);
        if (stopped !== null) {
            await completeStepBack(container).run({ input: stopped });
        }
        return new StepResponse(stopped !== null);
    },
);
