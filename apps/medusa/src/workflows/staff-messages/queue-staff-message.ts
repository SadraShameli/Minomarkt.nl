import {
    createWorkflow,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import type { MessageKind } from '@minomarkt/shared/values/message-kinds';

import { queueMessage } from '~/workflows/messages/queue-message';

export interface StaffMessage {
    readonly key: string;
    readonly kind:
        | typeof MessageKind.StaffEmailConfirm
        | typeof MessageKind.StaffPasswordReset;
    readonly subject: { readonly id: string; readonly type: string };
    readonly receiver: string;
    readonly values: object;
}

export const queueStaffMessage = createWorkflow(
    'queue-staff-message',
    (input: WorkflowData<StaffMessage>) =>
        new WorkflowResponse(queueMessage(input)),
);
