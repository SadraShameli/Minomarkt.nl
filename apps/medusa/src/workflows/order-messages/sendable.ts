import type { MessagesWay } from '@minomarkt/shared/shapes/order';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import {
    DocumentKind,
    OrderState,
    WayToPay,
} from '@minomarkt/shared/values/order';

import { hasSmsKind, type Usable } from '~/workflows/messages/channels';
import type { CustomerOrder } from '~/workflows/orders/read/customer-order';

import type { RefundKind } from './refund-message';
import type { SendableKind } from './shapes';

export type OrderToTellAbout = Pick<
    CustomerOrder,
    'openCents' | 'receipts' | 'receivedAt' | 'state' | 'way'
>;

function kindsOfState({
    openCents,
    receivedAt,
    state,
    way,
}: OrderToTellAbout): SendableKind[] {
    switch (state) {
        case OrderState.WaitingForPayment: {
            return [MessageKind.PaymentLink];
        }
        case OrderState.PaymentExpired: {
            return [MessageKind.OrderUnpaid];
        }
        case OrderState.Received:
        case OrderState.Preparing: {
            return [
                MessageKind.OrderConfirmed,
                MessageKind.OrderDetails,
                ...(way === WayToPay.Online && openCents > 0
                    ? [MessageKind.PaymentLink]
                    : []),
            ];
        }
        case OrderState.Ready: {
            return [MessageKind.OrderReady, MessageKind.OrderDetails];
        }
        case OrderState.PickedUp:
        case OrderState.NotPickedUp: {
            return [MessageKind.OrderDetails];
        }
        case OrderState.CancelRequested: {
            return [];
        }
        case OrderState.Cancelled: {
            return [
                receivedAt === null
                    ? MessageKind.OrderUnpaid
                    : MessageKind.OrderCancelled,
            ];
        }
    }
}

export function sendableKinds(
    order: OrderToTellAbout,
    refundKind: RefundKind | null,
): SendableKind[] {
    const has = (wanted: DocumentKind): boolean =>
        order.receipts.some(({ kind }) => kind === wanted);
    const isOver =
        order.state === OrderState.PickedUp ||
        order.state === OrderState.NotPickedUp;
    const refundReceipt =
        refundKind === MessageKind.OrderRefunded
            ? MessageKind.ReceiptRefunded
            : MessageKind.ReceiptPartRefunded;
    return [
        ...kindsOfState(order),
        ...(isOver && has(DocumentKind.Receipt) ? [MessageKind.Receipt] : []),
        ...(refundKind === null ? [] : [refundKind]),
        ...(refundKind !== null && has(DocumentKind.RefundReceipt)
            ? [refundReceipt]
            : []),
    ];
}

function hasSms(kind: SendableKind | typeof MessageKind.OrderNote): boolean {
    return kind === MessageKind.OrderReady || hasSmsKind(kind);
}

export function wayOf(
    kind: SendableKind | typeof MessageKind.OrderNote,
    { email, phone }: Usable,
    smsEnabled: boolean,
): MessagesWay {
    if (email !== null) {
        return MessageChannel.Email;
    }
    return hasSms(kind) && smsEnabled && phone !== null
        ? MessageChannel.Sms
        : null;
}
