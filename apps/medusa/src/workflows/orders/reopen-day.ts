import {
    createWorkflow,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import type { ReopenDayInput } from '@minomarkt/shared/shapes/pickup';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { logAction } from '../access/log-action.ts';
import { changePickupDay } from './change-pickup-day.ts';

export const reopenDay = createWorkflow(
    'reopen-day',
    (input: WorkflowData<ReopenDayInput>) => {
        const answer = changePickupDay(
            transform({ input }, (given) => ({
                ...given.input,
                closing: null,
            })),
        );
        logAction(
            transform({ input }, ({ input: asked }) => ({
                action: StaffAction.PickupReopen,
                channel: asked.channel,
                details: {},
                key: asked.key,
                person: asked.actor,
                result: ActionResult.Done,
                subject: asked.day,
            })),
        );
        return new WorkflowResponse(answer);
    },
);
