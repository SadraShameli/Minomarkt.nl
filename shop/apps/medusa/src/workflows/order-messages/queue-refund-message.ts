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
import { DocumentKind, PaymentOutcome } from '@minomarkt/shared/values/order';

import { withOrderLock } from '../../lib/locks.ts';
import { DOCUMENTS_MODULE } from '../../modules/documents/index.ts';
import type { DocumentsService } from '../../modules/documents/service.ts';
import { PAYMENTS_MODULE } from '../../modules/payments/index.ts';
import type { PaymentsService } from '../../modules/payments/service.ts';
import { SYSTEM_MODULE } from '../../modules/system/index.ts';
import type { SystemService } from '../../modules/system/service.ts';
import { SubjectType } from '../messages/person-message.ts';
import { queueMessage } from '../messages/queue-message.ts';
import { readCustomerOrder } from '../orders/read/customer-order.ts';
import { readOrderMoney } from '../place/read-order-money.ts';
import type { RefundRow } from '../refunds/refund-shares.ts';
import {
    receiptAddress,
    type RefundMessage,
    refundMessage,
    refundMessageKey,
} from './refund-message.ts';

export type RefundOfOrder = ShopEventContent<typeof ShopEvent.RefundChanged>;

async function readRefundsOfSale(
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
    const key = [
        MessageKind.OrderPartRefunded,
        MessageKind.OrderRefunded,
    ].map((kind) => refundMessageKey(orderId, kind, actionId));
    const queued = await scope
        .resolve<SystemService>(SYSTEM_MODULE)
        .listMessages({ key }, { select: ['id'], take: 1 });
    return queued.length > 0;
}

async function readReceipt(
    scope: MedusaContainer,
    refundIds: readonly string[],
): Promise<string | null> {
    const [receipt] = await scope
        .resolve<DocumentsService>(DOCUMENTS_MODULE)
        .listDocuments(
            { kind: DocumentKind.RefundReceipt, refund_id: [...refundIds] },
            { order: { made_on: 'DESC' }, select: ['id'], take: 1 },
        );
    return receipt?.id ?? null;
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
        const { actionId, amountCents, changed, kind, refundIds } = message;
        const [order, receiptId] = await Promise.all([
            readCustomerOrder(container, orderId),
            readReceipt(container, refundIds),
        ]);
        return new StepResponse({
            key: refundMessageKey(orderId, kind, actionId),
            kind,
            subject: { id: orderId, type: SubjectType.Order },
            values: {
                amountCents,
                changed,
                order,
                receiptAddress:
                    receiptId === null
                        ? null
                        : receiptAddress(order.address, receiptId),
            },
        });
    },
);

export const queueRefundMessage = createWorkflow(
    'queue-refund-message',
    (input: WorkflowData<RefundOfOrder>) => {
        withOrderLock(input.orderId, () => {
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
