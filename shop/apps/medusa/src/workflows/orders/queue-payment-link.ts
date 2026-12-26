import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';

import { SubjectType } from '../messages/person-message.ts';
import { queueMessage } from '../messages/queue-message.ts';
import { readMessageOrder } from './order-messages.ts';

export interface PaymentLinkInput {
    readonly orderId: string;
    readonly attemptId: string;
    readonly isChange: boolean;
}

const readOrderWithLink = createStep(
    'read-order-with-link',
    async ({ orderId }: PaymentLinkInput, { container }) =>
        new StepResponse(await readMessageOrder(container, orderId)),
);

export const queuePaymentLink = createWorkflow(
    'queue-payment-link',
    (input: WorkflowData<PaymentLinkInput>) => {
        const order = readOrderWithLink(input);
        const queued = queueMessage(
            transform({ input, order }, (given) => ({
                key: [
                    'order',
                    given.input.orderId,
                    MessageKind.PaymentLink,
                    given.input.attemptId,
                ].join(':'),
                kind: MessageKind.PaymentLink,
                subject: { type: SubjectType.Order, id: given.input.orderId },
                values: {
                    changed: given.input.isChange,
                    order: given.order.customer,
                    payAddress: given.order.payAddress,
                },
            })),
        );
        return new WorkflowResponse(queued);
    },
);
