import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import type { ShopEvent, ShopEventContent } from '@minomarkt/shared/events';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { PaymentOutcome } from '@minomarkt/shared/values/order';

import { PAYMENTS_MODULE } from '~/modules/payments/index';
import type { PaymentsService } from '~/modules/payments/service';
import { SYSTEM_MODULE } from '~/modules/system/index';
import type { SystemService } from '~/modules/system/service';
import { orderMessageLanguage } from '~/workflows/messages/language-of';
import { SubjectType } from '~/workflows/messages/person-message';
import { queueMessage } from '~/workflows/messages/queue-message';
import { asCustomerRead } from '~/workflows/orders/read/as-customer-read';
import { readCustomerOrder } from '~/workflows/orders/read/customer-order';
import { withWholeOrder } from '~/workflows/orders/whole-order';
import { readOrderMoney } from '~/workflows/place/read-order-money';
import type { RefundRow } from '~/workflows/refunds/refund-shares';

import {
    type RefundMessage,
    refundMessage,
    refundMessageKey,
} from './refund-message';

export type RefundOfOrder = ShopEventContent<typeof ShopEvent.RefundChanged>;

export async function readRefundsOfSale(
    scope: MedusaContainer,
    orderId: string,
): Promise<RefundRow[]> {
    const payments = scope.resolve<PaymentsService>(PAYMENTS_MODULE);
    const [refunds, online] = await Promise.all([
        payments.listRefundRecords({ order_id: orderId }),
        payments.listMolliePayments({ order_id: orderId }),
    ]);
    const booked = new Set(
        online
            .filter(({ outcome }) => outcome === PaymentOutcome.Booked)
            .map(({ id }) => id),
    );
    return refunds.filter(
        ({ mollie_payment_id: paymentId }) =>
            paymentId === null || booked.has(paymentId),
    );
}

async function isQueued(
    scope: MedusaContainer,
    orderId: string,
    { actionId }: RefundMessage,
): Promise<boolean> {
    const key = [MessageKind.OrderPartRefunded, MessageKind.OrderRefunded].map(
        (kind) => refundMessageKey(orderId, kind, actionId),
    );
    const queued = await scope
        .resolve<SystemService>(SYSTEM_MODULE)
        .listMessages({ key }, { select: ['id'], take: 1 });
    return queued.length > 0;
}

const prepareRefundMessage = createStep(
    'prepare-refund-message',
    async ({ orderId, refundId }: RefundOfOrder, { container }) => {
        const [refunds, money] = await Promise.all([
            readRefundsOfSale(container, orderId),
            readOrderMoney(container, orderId),
        ]);
        const message = refundMessage(refunds, refundId, money);
        if (message === null || (await isQueued(container, orderId, message))) {
            return new StepResponse(null);
        }
        const { actionId, kind, ...refund } = message;
        const [language, dutch] = await Promise.all([
            orderMessageLanguage(container, orderId),
            readCustomerOrder(container, orderId),
        ]);
        const order = await asCustomerRead(container, orderId, dutch, language);
        return new StepResponse({
            language,
            key: refundMessageKey(orderId, kind, actionId),
            kind,
            subject: { id: orderId, type: SubjectType.Order },
            values: { ...refund, order },
        });
    },
);

export const queueRefundMessage = createWorkflow(
    'queue-refund-message',
    (input: WorkflowData<RefundOfOrder>) => {
        withWholeOrder(input.orderId, () => {
            const message = prepareRefundMessage(input);
            when(
                'customer-hears-of-the-refund',
                { message },
                (given) => given.message !== null,
            ).then(() => {
                queueMessage(
                    transform({ message }, (given) => {
                        if (given.message === null) {
                            throw new Error('This refund has no message.');
                        }
                        return given.message;
                    }),
                );
            });
        });
        return new WorkflowResponse(input.refundId);
    },
);
