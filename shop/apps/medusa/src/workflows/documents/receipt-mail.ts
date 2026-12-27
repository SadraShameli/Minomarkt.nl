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
import {
    DocumentKind,
    RefundState,
} from '@minomarkt/shared/values/order';

import type { StoredDocument } from '~/modules/documents/service';
import { SYSTEM_MODULE } from '~/modules/system/index';
import type { SystemService } from '~/modules/system/service';
import {
    subjectOf,
    subjectText,
    SubjectType,
} from '../messages/person-message.ts';
import { queueMessage } from '../messages/queue-message.ts';
import { readRefundsOfSale } from '../order-messages/queue-refund-message.ts';
import { receiptAddress } from '../order-messages/refund-message.ts';
import { readCustomerOrder } from '../orders/read/customer-order.ts';
import { withWholeOrder } from '../orders/whole-order.ts';
import { readOrderMoney } from '../place/read-order-money.ts';
import { documentFor } from './make-document.ts';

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

async function kindOf(
    scope: MedusaContainer,
    { orderId, refundId }: ReceiptMailInput,
): Promise<ReceiptKind> {
    if (refundId === null) {
        return MessageKind.Receipt;
    }
    const [refunds, { chargedBackCents, paidCents }] = await Promise.all([
        readRefundsOfSale(scope, orderId),
        readOrderMoney(scope, orderId),
    ]);
    const own = refunds.find(({ id }) => id === refundId);
    const backCents = refunds
        .filter(
            ({ requested_at, state }) =>
                state === RefundState.Done &&
                own !== undefined &&
                requested_at <= own.requested_at,
        )
        .reduce((sum, { amount_cents }) => sum + amount_cents, 0);
    return backCents + chargedBackCents >= paidCents
        ? MessageKind.ReceiptRefunded
        : MessageKind.ReceiptPartRefunded;
}

const prepareReceiptMail = createStep(
    'prepare-receipt-mail',
    async (input: ReceiptMailInput, { container }) => {
        const { documentId, orderId, receipt } = input;
        if (await hasReceiptMail(container, orderId, documentId)) {
            return new StepResponse(null);
        }
        const [kind, order] = await Promise.all([
            kindOf(container, input),
            readCustomerOrder(container, orderId),
        ]);
        return new StepResponse({
            key: mailKey(orderId, kind, documentId),
            kind,
            subject: { id: orderId, type: SubjectType.Order },
            values: ReceiptValues.parse({
                order,
                receipt,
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
