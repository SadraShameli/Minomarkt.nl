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
import { ReceiptValues } from '@minomarkt/emails/lib/receipt-values';
import type { Receipt } from '@minomarkt/shared/shapes/receipt';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { DocumentKind } from '@minomarkt/shared/values/order';

import type { StoredDocument } from '~/modules/documents/service';
import { SYSTEM_MODULE } from '~/modules/system/index';
import type { SystemService } from '~/modules/system/service';
import { orderMessageLanguage } from '~/workflows/messages/language-of';
import {
    subjectOf,
    subjectText,
    SubjectType,
} from '~/workflows/messages/person-message';
import { queueMessage } from '~/workflows/messages/queue-message';
import { readRefundsOfSale } from '~/workflows/order-messages/queue-refund-message';
import {
    receiptAddress,
    refundMessage,
    type RefundOfReceipt,
    refundOfReceipt,
} from '~/workflows/order-messages/refund-message';
import {
    asCustomerRead,
    receiptAsCustomerRead,
} from '~/workflows/orders/read/as-customer-read';
import { readCustomerOrder } from '~/workflows/orders/read/customer-order';
import { withWholeOrder } from '~/workflows/orders/whole-order';
import { readOrderMoney } from '~/workflows/place/read-order-money';

import { documentFor } from './make-document';

const RECEIPT_KINDS = [
    MessageKind.Receipt,
    MessageKind.ReceiptPartRefunded,
    MessageKind.ReceiptRefunded,
] as const;

type ReceiptKind = (typeof RECEIPT_KINDS)[number];

interface ReceiptMailInput {
    readonly documentId: string;
    readonly orderId: string;
    readonly receipt: Receipt;
    readonly refundId: string | null;
}

function mailKey(
    orderId: string,
    kind: ReceiptKind,
    documentId: string,
): string {
    return `order:${orderId}:${kind}:${documentId}`;
}

export async function hasReceiptMail(
    scope: MedusaContainer,
    orderId: string,
    documentId: string,
): Promise<boolean> {
    const queued = await scope
        .resolve<SystemService>(SYSTEM_MODULE)
        .listMessages(
            {
                key: RECEIPT_KINDS.map((kind) =>
                    mailKey(orderId, kind, documentId),
                ),
            },
            { select: ['id'], take: 1 },
        );
    return queued.length > 0;
}

export async function readOrdersWithReceiptMail(
    scope: MedusaContainer,
    orderIds: readonly string[],
): Promise<ReadonlySet<string>> {
    const queued = await scope
        .resolve<SystemService>(SYSTEM_MODULE)
        .listMessages(
            {
                kind: MessageKind.Receipt,
                subject: orderIds.map((id) =>
                    subjectText({ id, type: SubjectType.Order }),
                ),
            },
            { select: ['subject'] },
        );
    return new Set(queued.map(({ subject }) => subjectOf(subject).id));
}

export async function refundOfMail(
    scope: MedusaContainer,
    { orderId, refundId }: Pick<ReceiptMailInput, 'orderId' | 'refundId'>,
): Promise<RefundOfReceipt & { readonly kind: ReceiptKind }> {
    if (refundId === null) {
        return { ...refundOfReceipt([], null), kind: MessageKind.Receipt };
    }
    const [refunds, money] = await Promise.all([
        readRefundsOfSale(scope, orderId),
        readOrderMoney(scope, orderId),
    ]);
    const refund = refundOfReceipt(refunds, refundId);
    const isWhole =
        !refund.changed &&
        refundMessage(refunds, refundId, money)?.kind ===
            MessageKind.OrderRefunded;
    return {
        ...refund,
        kind: isWhole
            ? MessageKind.ReceiptRefunded
            : MessageKind.ReceiptPartRefunded,
    };
}

const prepareReceiptMail = createStep(
    'prepare-receipt-mail',
    async (input: ReceiptMailInput, { container }) => {
        const { documentId, orderId, receipt } = input;
        if (await hasReceiptMail(container, orderId, documentId)) {
            return new StepResponse(null);
        }
        const [language, dutch, { kind, ...refund }] = await Promise.all([
            orderMessageLanguage(container, orderId),
            readCustomerOrder(container, orderId),
            refundOfMail(container, input),
        ]);
        const [order, shownReceipt] = await Promise.all([
            asCustomerRead(container, orderId, dutch, language),
            receiptAsCustomerRead(container, orderId, receipt, language, dutch),
        ]);
        return new StepResponse({
            key: mailKey(orderId, kind, documentId),
            language,
            kind,
            subject: { id: orderId, type: SubjectType.Order },
            values: ReceiptValues.parse({
                ...refund,
                order,
                receipt: shownReceipt,
                receiptAddress: receiptAddress(order.address, documentId),
            }),
        });
    },
);

const queueReceiptMail = createWorkflow(
    'queue-receipt-mail',
    (input: WorkflowData<ReceiptMailInput>) => {
        withWholeOrder(input.orderId, () => {
            const mail = prepareReceiptMail(input);
            when(
                'customer-gets-the-receipt',
                { mail },
                (given) => given.mail !== null,
            ).then(() => {
                queueMessage(
                    transform({ mail }, (given) => {
                        if (given.mail === null) {
                            throw new Error('This receipt has no mail.');
                        }
                        return given.mail;
                    }),
                );
            });
        });
        return new WorkflowResponse(input.documentId);
    },
);

async function mailDocument(
    scope: MedusaContainer,
    orderId: string,
    refundId: string | null,
    { content, id }: StoredDocument,
): Promise<void> {
    await queueReceiptMail(scope).run({
        input: { documentId: id, orderId, receipt: content, refundId },
    });
}

export async function mailReceipt(
    scope: MedusaContainer,
    orderId: string,
): Promise<void> {
    const document = await documentFor(scope, {
        kind: DocumentKind.Receipt,
        orderId,
    });
    if (document !== null) {
        await mailDocument(scope, orderId, null, document);
    }
}

export async function makeRefundReceipt(
    scope: MedusaContainer,
    orderId: string,
    refundId: string,
): Promise<void> {
    const document = await documentFor(scope, {
        kind: DocumentKind.RefundReceipt,
        orderId,
        refundId,
    });
    if (document !== null) {
        await mailDocument(scope, orderId, refundId, document);
    }
}
