import {
    createWorkflow,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import type { CloseDayInput } from '@minomarkt/shared/shapes/pickup';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { logAction } from '../access/log-action.ts';
import { changePickupDay } from './change-pickup-day.ts';

export const closeDay = createWorkflow(
    'close-day',
    (input: WorkflowData<CloseDayInput>) => {
        const answer = changePickupDay(
            transform({ input }, ({ input: { reason, ...asked } }) => ({
                ...asked,
                closing: { reason },
            })),
        );
        logAction(
            transform({ answer, input }, (given) => ({
                action: StaffAction.PickupClose,
                channel: given.input.channel,
                details: { orders: given.answer.orderIds.length },
                key: given.input.key,
                person: given.input.actor,
                result: ActionResult.Done,
                subject: given.input.day,
            })),
        );
        return new WorkflowResponse(answer);
    },
);
