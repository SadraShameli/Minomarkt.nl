import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import type { Actor } from '@minomarkt/shared/shapes/staff';
import type { Channel } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { logAction } from '~/workflows/access/log-action';

import { sendMessageAgain } from './send-message';

export interface RetryMessageInput {
    readonly actor: Actor;
    readonly channel: Channel;
    readonly key: string;
    readonly messageId: string;
}

const sendAgainStep = createStep(
    'send-message-again',
    async ({ messageId }: RetryMessageInput, { container }) => {
        const { channel, kind, state } = await sendMessageAgain(
            container,
            messageId,
        );
        return new StepResponse({ channel, kind, state });
    },
);

export const retryMessage = createWorkflow(
    'retry-message',
    (input: WorkflowData<RetryMessageInput>) => {
        const sent = sendAgainStep(input);
        logAction(
            transform({ input, sent }, (given) => ({
                action: StaffAction.MessageRetry,
                channel: given.input.channel,
                details: {
                    channel: given.sent.channel,
                    kind: given.sent.kind,
                },
                key: given.input.key,
                person: given.input.actor,
                result: ActionResult.Done,
                subject: given.input.messageId,
            })),
        );
        return new WorkflowResponse(
            transform({ sent }, (given) => ({ state: given.sent.state })),
        );
    },
);
