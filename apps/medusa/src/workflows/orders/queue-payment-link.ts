import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';

import { readProblem } from '~/lib/problem';
import { SubjectType } from '~/workflows/messages/person-message';
import { queueMessage } from '~/workflows/messages/queue-message';
import {
    type PaymentToStart,
    startPayment,
} from '~/workflows/payments/start-payment';

import { readMessageOrder } from './order-messages';

const PAYMENT_CAN_FOLLOW: ReadonlySet<ProblemCode | undefined> = new Set([
    ProblemCode.PaymentNotPossible,
    ProblemCode.PaymentUnanswered,
]);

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

export async function startByLink(
    scope: MedusaContainer,
    {
        actor,
        channel,
        key,
        method,
        orderId,
        placedForCents,
    }: Omit<PaymentToStart, 'cardToken'>,
): Promise<string | null> {
    try {
        const { result } = await startPayment(scope).run({
            input: {
                actor,
                cardToken: null,
                channel,
                key,
                method,
                orderId,
                ...(placedForCents !== undefined && { placedForCents }),
            },
        });
        return result.payAddress;
    } catch (error) {
        if (!PAYMENT_CAN_FOLLOW.has(readProblem(error)?.code)) {
            throw error;
        }
        return null;
    }
}
