import type { MedusaContainer } from '@medusajs/framework/types';
import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import { OrderState } from '@minomarkt/shared/values/order';
import {
    CORRECT_STEPS,
    ORDER_STEPS,
} from '@minomarkt/shared/values/order-steps';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { readLastChange, type StateChangeRow } from '~/modules/orders/history';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import type { LogActionInput } from '~/workflows/access/log-action';
import { readActorOfChange } from '~/workflows/place/change-state';

async function requireLastChange(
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

const STAFF_STEPS: ReadonlySet<OrderState> = new Set([
    OrderState.Preparing,
    OrderState.Ready,
    OrderState.PickedUp,
    OrderState.NotPickedUp,
]);

type StepAction =
    typeof StaffAction.OrderCorrectStep | typeof StaffAction.OrderStep;

type Step = Pick<StateChangeRow, 'from_state' | 'to_state'>;

export interface LineOfStep {
    readonly action: StepAction;
    readonly key: string;
    readonly subject: string;
}

export function actionOfStep({
    from_state: from,
    to_state: to,
}: Step): StepAction | null {
    if (from === null) {
        return null;
    }
    if (CORRECT_STEPS[from].includes(to)) {
        return StaffAction.OrderCorrectStep;
    }
    return STAFF_STEPS.has(to) && ORDER_STEPS[from].includes(to)
        ? StaffAction.OrderStep
        : null;
}

export function lineOfStep(change: StateChangeRow): LineOfStep | null {
    const action = actionOfStep(change);
    return action === null
        ? null
        : { action, key: `order-step:${change.id}`, subject: change.order_id };
}

export async function entryOfStep(
    scope: MedusaContainer,
    change: StateChangeRow,
): Promise<LogActionInput> {
    const known = lineOfStep(change);
    if (known === null) {
        throw new Error(`Order ${change.order_id} took no step of the staff.`);
    }
    const { action, ...line } = known;
    const taken = {
        ...line,
        channel: change.channel,
        details: {
            from: change.from_state ?? undefined,
            to: change.to_state,
        },
        person: await readActorOfChange(scope, change),
        result: ActionResult.Done,
    };
    return action === StaffAction.OrderCorrectStep
        ? { ...taken, action }
        : { ...taken, action };
}

export const readLineOfStep = createStep(
    'read-line-of-step',
    async ({ orderId }: { orderId: string }, { container }) =>
        new StepResponse(
            await entryOfStep(
                container,
                await requireLastChange(container, orderId),
            ),
        ),
);
