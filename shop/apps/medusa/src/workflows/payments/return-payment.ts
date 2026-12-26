import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { SentBackCause } from '@minomarkt/emails/lib/alerts';
import { ProblemCode } from '@minomarkt/shared/problems';
import { AlertKind, MessageKind } from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';

import { throwProblem } from '../../lib/problem.ts';
import { PAYMENTS_MODULE } from '../../modules/payments/index.ts';
import type { PaymentsService } from '../../modules/payments/service.ts';
import { SubjectType } from '../messages/person-message.ts';
import { queueMessage } from '../messages/queue-message.ts';
import { type OrderAlert, raiseOrderAlerts } from '../orders/alerts.ts';
import { readMessageOrder } from '../orders/order-messages.ts';
import type { PaymentToReturn } from '../refunds/save-refund-records.ts';
import {
    RefundAnswer,
    sendPaymentBack,
    type SentRefund,
} from '../refunds/send-refund.ts';

const readReturn = createStep(
    'read-returned-payment',
    async ({ orderId, refundId }: ReturnToTell, { container }) => {
        const [refund] = await container
            .resolve<PaymentsService>(PAYMENTS_MODULE)
            .listRefundRecords({ id: refundId }, { take: 1 });
        if (!refund) {
            return throwProblem(ProblemCode.NotFound, {});
        }
        const { customer } = await readMessageOrder(container, orderId);
        const alert: OrderAlert = {
            kind: AlertKind.PaymentSentBack,
            subject: { type: SubjectType.Order, id: orderId, event: refundId },
            values: {
                alert: AlertKind.PaymentSentBack,
                orderId,
                number: customer.number,
                amountCents: refund.amount_cents,
                cause:
                    customer.state === OrderState.Cancelled
                        ? SentBackCause.OrderCancelled
                        : SentBackCause.PaidTwice,
            },
        };
        return new StepResponse({
            alerts: [alert],
            message: {
                key: [
                    'order',
                    orderId,
                    MessageKind.PaymentReturned,
                    refundId,
                ].join(':'),
                kind: MessageKind.PaymentReturned,
                subject: { type: SubjectType.Order, id: orderId },
                values: {
                    amountCents: refund.amount_cents,
                    firstName: customer.contact.firstName,
                    number: customer.number,
                },
            },
        });
    },
);

interface ReturnToTell {
    readonly orderId: string;
    readonly refundId: string;
}

const tellReturn = createWorkflow(
    'return-payment',
    (input: WorkflowData<ReturnToTell>) => {
        const told = readReturn(input);
        queueMessage(transform({ told }, (given) => given.told.message));
        raiseOrderAlerts(told.alerts);
        return new WorkflowResponse(input.refundId);
    },
);

export async function returnPayment(
    scope: MedusaContainer,
    payment: PaymentToReturn,
): Promise<SentRefund[]> {
    const refunds = await sendPaymentBack(scope, payment);
    for (const { answer, refundId } of refunds) {
        if (answer !== RefundAnswer.Refused) {
            await tellReturn(scope).run({
                input: { orderId: payment.orderId, refundId },
            });
        }
    }
    return refunds;
}
