import type { MedusaContainer } from '@medusajs/framework/types';
import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import { CORRECT_STEPS } from '@minomarkt/shared/values/order-steps';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import {
    readLastChange,
    type StateChangeRow,
} from '~/modules/orders/history';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import type { LogActionInput } from '../access/log-action.ts';
import { readActorOfChange } from '../place/change-state.ts';

export async function requireLastChange(
    scope: MedusaContainer,
    orderId: string,
): Promise<StateChangeRow> {
    const change = await readLastChange(
        scope.resolve<OrdersService>(ORDERS_MODULE),
        orderId,
    );
    if (change === null) {
        throw new Error(`Order ${orderId} has taken no step.`);
    }
    return change;
}

export const readLineOfStep = createStep(
    'read-line-of-step',
    async ({ orderId }: { orderId: string }, { container }) => {
        const change = await requireLastChange(container, orderId);
        const { channel, from_state: from, id, to_state: to } = change;
        const isBack = from !== null && CORRECT_STEPS[from].includes(to);
        const taken = {
            channel,
            details: { from: from ?? undefined, to },
            key: `order-step:${id}`,
            person: await readActorOfChange(container, change),
            result: ActionResult.Done,
            subject: orderId,
        };
        const line: LogActionInput = isBack
            ? { ...taken, action: StaffAction.OrderCorrectStep }
            : { ...taken, action: StaffAction.OrderStep };
        return new StepResponse(line);
    },
);
