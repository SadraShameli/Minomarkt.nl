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
import { emitEventStep } from '@medusajs/medusa/core-flows';
import { ReceiptValues } from '@minomarkt/emails/lib/receipt-values';
import { ShopEvent } from '@minomarkt/shared/events';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Id } from '@minomarkt/shared/shapes/basics';
import { Receipt } from '@minomarkt/shared/shapes/receipt';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { DocumentKind } from '@minomarkt/shared/values/order';
import type { Channel } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { readProblem, throwProblem } from '~/lib/problem';
import { DOCUMENTS_MODULE } from '~/modules/documents/index';
import type { DocumentsService } from '~/modules/documents/service';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { type StaffActor, writeRefused } from '~/modules/staff/access/log';
import { logAction } from '~/workflows/access/log-action';
import { SubjectType } from '~/workflows/messages/person-message';
import {
    type QueueAnswer,
    queueMessage,
    type QueueMessageInput,
} from '~/workflows/messages/queue-message';
import { smsValuesOf } from '~/workflows/orders/order-messages';
import { receiptAsCustomerRead } from '~/workflows/orders/read/as-customer-read';
import type { CustomerOrder } from '~/workflows/orders/read/customer-order';
import { withWholeOrder } from '~/workflows/orders/whole-order';
import { refuseOrder } from '~/workflows/place/change-state';
import { noteIdOf } from '~/workflows/staff-orders/add-note';
import { findRecord } from '~/workflows/staff-orders/read/find-record';

import { type OrderFacts, readOrderFacts } from './order-facts';
import { readRefundsOfSale } from './queue-refund-message';
import { receiptAddress, refundOfReceipt } from './refund-message';
import { sendableKinds, wayOf } from './sendable';
import type { SendableKind, SendOrderMessageBody } from './shapes';

export type SendOrderMessageInput = SendOrderMessageBody & {
    readonly actor: StaffActor;
    readonly channel: Channel;
    readonly orderId: Id;
};

type Content = Pick<QueueMessageInput, 'kind' | 'values'> & {
    readonly smsValues?: object;
};

const RECEIPT_KINDS = {
    [MessageKind.Receipt]: DocumentKind.Receipt,
    [MessageKind.ReceiptPartRefunded]: DocumentKind.RefundReceipt,
    [MessageKind.ReceiptRefunded]: DocumentKind.RefundReceipt,
} as const;

async function receiptValues(
    scope: MedusaContainer,
    orderId: string,
    order: CustomerOrder,
    kind: DocumentKind,
    language: OrderFacts['language'],
) {
    const newest = order.receipts
        .filter((receipt) => receipt.kind === kind)
        .toSorted((one, other) => other.madeOn.localeCompare(one.madeOn))[0];
    if (!newest) {
        return throwProblem(ProblemCode.NotFound, {});
    }
    const [document, refunds] = await Promise.all([
        scope
            .resolve<DocumentsService>(DOCUMENTS_MODULE)
            .retrieveDocument(newest.id, {
                select: ['id', 'content', 'refund_id'],
            }),
        readRefundsOfSale(scope, orderId),
    ]);
    return ReceiptValues.parse({
        ...refundOfReceipt(refunds, document.refund_id),
        order,
        receipt: await receiptAsCustomerRead(
            scope,
            orderId,
            Receipt.parse(document.content),
            language,
        ),
        receiptAddress: receiptAddress(order.address, newest.id),
    });
}

async function contentOf(
    scope: MedusaContainer,
    orderId: string,
    kind: SendableKind,
    { language, order, payAddress, refund, usable }: OrderFacts,
): Promise<Content> {
    const sms = smsValuesOf(order);
    switch (kind) {
        case MessageKind.OrderConfirmed: {
            return {
                kind,
                smsValues: {
                    ...sms,
                    address: order.address,
                    late: order.late,
                    pickup: order.pickup,
                },
                values: { order },
            };
        }
        case MessageKind.OrderReady: {
            return usable.email === null
                ? { kind: MessageKind.OrderReadySms, values: sms }
                : { kind, values: { order } };
        }
        case MessageKind.OrderCancelled: {
            return {
                kind,
                smsValues: { ...sms, unpaid: false },
                values: { order },
            };
        }
        case MessageKind.OrderUnpaid: {
            return {
                kind,
                smsValues: { ...sms, unpaid: true },
                values: {
                    order,
                    payAddress: order.possible.pay.possible ? payAddress : null,
                },
            };
        }
        case MessageKind.PaymentLink: {
            return {
                kind,
                values: {
                    changed: order.receivedAt !== null,
                    order,
                    payAddress,
                },
            };
        }
        case MessageKind.OrderDetails: {
            return { kind, values: { order } };
        }
        case MessageKind.OrderPartRefunded:
        case MessageKind.OrderRefunded: {
            return refund === null
                ? throwProblem(ProblemCode.NotFound, {})
                : {
                      kind,
                      values: {
                          amountCents: refund.amountCents,
                          changed: refund.changed,
                          order,
                          refundedEarlierCents: refund.refundedEarlierCents,
                      },
                  };
        }
        case MessageKind.Receipt:
        case MessageKind.ReceiptPartRefunded:
        case MessageKind.ReceiptRefunded: {
            return {
                kind,
                values: await receiptValues(
                    scope,
                    orderId,
                    order,
                    RECEIPT_KINDS[kind],
                    language,
                ),
            };
        }
    }
}

interface CustomerNote {
    readonly id: string;
    readonly text: string;
}

interface PreparedMessage {
    readonly message: QueueMessageInput;
    readonly note: CustomerNote | null;
}

const prepareOrderMessage = createStep(
    'prepare-order-message',
    async (
        input: SendOrderMessageInput,
        { container },
    ): Promise<StepResponse<PreparedMessage>> => {
        const { key, orderId } = input;
        await findRecord(container, orderId);
        const facts = await readOrderFacts(container, orderId);
        const { order, refund, smsEnabled, usable } = facts;
        const shared = {
            byHand: true,
            language: facts.language,
            subject: { id: orderId, type: SubjectType.Order },
        };
        if ('note' in input) {
            const { note } = input;
            if (wayOf(MessageKind.OrderNote, usable, smsEnabled) === null) {
                return refuseOrder(container, orderId);
            }
            const noteId = noteIdOf(orderId, key);
            return new StepResponse({
                message: {
                    ...shared,
                    key: `order:${orderId}:${MessageKind.OrderNote}:${noteId}`,
                    kind: MessageKind.OrderNote,
                    smsValues: { note, number: order.number },
                    values: { note, order },
                } as QueueMessageInput,
                note: { id: noteId, text: note },
            });
        }
        const isSendable = sendableKinds(order, refund?.kind ?? null).includes(
            input.kind,
        );
        if (!isSendable || wayOf(input.kind, usable, smsEnabled) === null) {
            return refuseOrder(container, orderId);
        }
        const content = await contentOf(container, orderId, input.kind, facts);
        return new StepResponse({
            message: {
                ...shared,
                ...content,
                key: `order:${orderId}:${content.kind}:again:${key}`,
            } as QueueMessageInput,
            note: null,
        });
    },
);

interface NoteToSave {
    readonly input: SendOrderMessageInput;
    readonly note: CustomerNote | null;
}

const saveCustomerNote = createStep(
    'save-note-to-customer',
    async ({ input: { actor, orderId }, note }: NoteToSave, { container }) => {
        if (note === null) {
            return new StepResponse(false, null);
        }
        const orders = container.resolve<OrdersService>(ORDERS_MODULE);
        const [known] = await orders.listOrderNotes(
            { id: note.id },
            { take: 1 },
        );
        if (known) {
            return new StepResponse(false, null);
        }
        await orders.createOrderNotes({
            id: note.id,
            order_id: orderId,
            text: note.text,
            person: actor.staffId,
            from_customer: false,
            visible_to_customer: true,
        });
        return new StepResponse(true, note.id);
    },
    async (id, { container }) => {
        if (id) {
            await container
                .resolve<OrdersService>(ORDERS_MODULE)
                .deleteOrderNotes(id);
        }
    },
);

const requireQueued = createStep(
    'require-queued-message',
    async (
        { answer, orderId }: { answer: QueueAnswer; orderId: string },
        { container },
    ) => {
        if (typeof answer === 'string') {
            return refuseOrder(container, orderId);
        }
        return new StepResponse(answer.id);
    },
);

const sendOne = createWorkflow(
    'send-order-message',
    (input: WorkflowData<SendOrderMessageInput>) => {
        const sent = withWholeOrder(input.orderId, () => {
            const prepared = prepareOrderMessage(input);
            const isNewNote = saveCustomerNote({ input, note: prepared.note });
            const answer = queueMessage(prepared.message);
            const messageId = requireQueued({
                answer,
                orderId: input.orderId,
            });
            return { isNewNote, kind: prepared.message.kind, messageId };
        });
        logAction(
            transform({ input, sent }, (given) => ({
                action: StaffAction.OrderMail,
                channel: given.input.channel,
                details: {
                    kind: given.sent.kind as MessageKind,
                    messageId: given.sent.messageId,
                },
                key: given.input.key,
                person: given.input.actor,
                result: ActionResult.Done,
                subject: given.input.orderId,
            })),
        );
        when('note-is-new', { sent }, (given) => given.sent.isNewNote).then(
            () => {
                emitEventStep({
                    eventName: ShopEvent.OrderChanged,
                    data: { orderId: input.orderId },
                });
            },
        );
        return new WorkflowResponse(sent.messageId);
    },
);

export async function sendOrderMessage(
    scope: MedusaContainer,
    input: SendOrderMessageInput,
): Promise<string> {
    const { actor, channel, orderId } = input;
    try {
        const { result } = await sendOne(scope).run({ input });
        return result;
    } catch (error) {
        const problem = readProblem(error);
        if (problem) {
            await writeRefused(scope, actor, {
                action: StaffAction.OrderMail,
                channel,
                details: { problem: problem.code },
                subject: orderId,
            });
        }
        throw error;
    }
}
