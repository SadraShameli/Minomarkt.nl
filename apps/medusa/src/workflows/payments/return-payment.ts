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
import {
    AlertKind,
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { readSettings } from '~/modules/system/settings/read';
import { readMessagesWay } from '~/workflows/messages/messages-way';
import { SubjectType } from '~/workflows/messages/person-message';
import { queueMessage } from '~/workflows/messages/queue-message';
import { dashboardKey } from '~/workflows/messages/raise-alert';
import { type OrderAlert, raiseOrderAlerts } from '~/workflows/orders/alerts';
import { readMessageOrder } from '~/workflows/orders/order-messages';
import { readRefundRecord } from '~/workflows/refunds/refund-shares';
import type { PaymentToReturn } from '~/workflows/refunds/save-refund-records';
import {
    RefundAnswer,
    sendPaymentBack,
    type SentRefund,
} from '~/workflows/refunds/send-refund';

interface ReturnToTell {
    readonly orderId: string;
    readonly refundId: string;
}

function subjectOf({ orderId, refundId }: ReturnToTell) {
    return { type: SubjectType.Order, id: orderId, event: refundId };
}

export function keyOfToldReturn(returned: ReturnToTell): string {
    return dashboardKey(AlertKind.PaymentSentBack, subjectOf(returned));
}

const readReturn = createStep(
    'read-returned-payment',
    async ({ orderId, refundId }: ReturnToTell, { container }) => {
        const [refund, { customer, shop }, { kinds }] = await Promise.all([
            readRefundRecord(container, refundId),
            readMessageOrder(container, orderId),
            readSettings(SettingGroup.Messages),
        ]);
        const way = await readMessagesWay(container, customer.contact);
        const alert: OrderAlert = {
            kind: AlertKind.PaymentSentBack,
            subject: subjectOf({ orderId, refundId }),
            values: {
                alert: AlertKind.PaymentSentBack,
                orderId,
                number: customer.number,
                amountCents: refund.amount_cents,
                cause:
                    customer.state === OrderState.Cancelled
                        ? SentBackCause.OrderCancelled
                        : SentBackCause.PaidTwice,
                tellsCustomer:
                    way === MessageChannel.Email &&
                    kinds[MessageKind.PaymentReturned],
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
                language: shop.language,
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
        if (answer === RefundAnswer.Accepted) {
            await tellReturn(scope).run({
                input: { orderId: payment.orderId, refundId },
            });
        }
    }
    return refunds;
}
