import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { emitEventStep } from '@medusajs/medusa/core-flows';
import { ShopEvent } from '@minomarkt/shared/events';

import { PAYMENTS_MODULE } from '../../modules/payments/index.ts';
import type { PaymentsService } from '../../modules/payments/service.ts';

const saveMessageStep = createStep(
    'save-mollie-message',
    async ({ mollieId }: { mollieId: string }, { container }) => {
        const { id } = await container
            .resolve<PaymentsService>(PAYMENTS_MODULE)
            .createMollieMessages({
                mollie_id: mollieId,
                received_at: new Date(),
            });
        return new StepResponse(id, id);
    },
    async (id, { container }) => {
        if (id) {
            await container
                .resolve<PaymentsService>(PAYMENTS_MODULE)
                .deleteMollieMessages(id);
        }
    },
);

export const saveMessage = createWorkflow(
    'save-mollie-message',
    (input: WorkflowData<{ mollieId: string }>) => {
        const messageId = saveMessageStep(input);
        emitEventStep({
            eventName: ShopEvent.MollieMessage,
            data: transform({ messageId }, (given) => ({
                messageId: given.messageId,
            })),
        });
        return new WorkflowResponse(messageId);
    },
);
