import {
    createWorkflow,
    transform,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import type { OutsideService } from '@minomarkt/shared/mode';
import type { Day } from '@minomarkt/shared/shapes/basics';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';

import { raiseAlert } from '../messages/raise-alert.ts';

export interface UnreadableKey {
    readonly day: Day;
    readonly service: OutsideService;
}

export const reportUnreadableKey = createWorkflow(
    'report-unreadable-key',
    (input: UnreadableKey) => {
        const subject = transform({ input }, ({ input: { day, service } }) => ({
            type: 'service',
            id: `${service}:${day}`,
        }));
        const values = transform({ input }, ({ input: { service } }) => ({
            service,
        }));
        raiseAlert(AlertKind.KeysUnreadable, subject, values);
        return new WorkflowResponse(subject);
    },
);
