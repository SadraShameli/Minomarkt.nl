import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import {
    DocumentKind,
    OrderState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import {
    type OrderToTellAbout,
    sendableKinds,
    wayOf,
} from '../../../src/workflows/order-messages/sendable.ts';

const AT = '2027-01-09T12:00:00.000Z';

function order(changes: Partial<OrderToTellAbout> = {}): OrderToTellAbout {
    return {
        openCents: 0,
        receipts: [],
        receivedAt: AT,
        state: OrderState.Received,
        way: WayToPay.Online,
        ...changes,
    };
}

function receipt(kind: DocumentKind) {
    return { id: 'doc_1', kind, madeOn: AT, number: '1' };
}

describe('which messages fit an order', () => {
    it.each([
        [OrderState.WaitingForPayment, [MessageKind.PaymentLink]],
        [OrderState.PaymentExpired, [MessageKind.OrderUnpaid]],
        [
            OrderState.Received,
            [MessageKind.OrderConfirmed, MessageKind.OrderDetails],
        ],
        [
            OrderState.Preparing,
            [MessageKind.OrderConfirmed, MessageKind.OrderDetails],
        ],
        [OrderState.Ready, [MessageKind.OrderReady, MessageKind.OrderDetails]],
        [OrderState.PickedUp, [MessageKind.OrderDetails]],
        [OrderState.NotPickedUp, [MessageKind.OrderDetails]],
        [OrderState.CancelRequested, []],
        [OrderState.Cancelled, [MessageKind.OrderCancelled]],
    ])('%s', (state, kinds) => {
        expect(sendableKinds(order({ state }), null)).toEqual(kinds);
    });

    it('has the link to pay the rest after a change', () => {
        const changed = { openCents: 350 };
        expect(sendableKinds(order(changed), null)).toContain(
            MessageKind.PaymentLink,
        );
        expect(
            sendableKinds(order({ ...changed, way: WayToPay.Cash }), null),
        ).not.toContain(MessageKind.PaymentLink);
    });

    it('tells of a cancel without payment that nothing was charged', () => {
        const unpaid = order({ receivedAt: null, state: OrderState.Cancelled });
        expect(sendableKinds(unpaid, null)).toEqual([MessageKind.OrderUnpaid]);
    });

    it('has a receipt only when it exists', () => {
        const receipts = [receipt(DocumentKind.Receipt)];
        expect(
            sendableKinds(
                order({ receipts, state: OrderState.PickedUp }),
                null,
            ),
        ).toContain(MessageKind.Receipt);
        expect(sendableKinds(order({ receipts }), null)).not.toContain(
            MessageKind.Receipt,
        );
    });

    it.each([
        [MessageKind.OrderRefunded, MessageKind.ReceiptRefunded],
        [MessageKind.OrderPartRefunded, MessageKind.ReceiptPartRefunded],
    ] as const)('has %s and its receipt after a refund', (kind, document) => {
        const refunded = order({
            receipts: [receipt(DocumentKind.RefundReceipt)],
            state: OrderState.Cancelled,
        });
        expect(sendableKinds(refunded, kind)).toEqual([
            MessageKind.OrderCancelled,
            kind,
            document,
        ]);
        expect(sendableKinds({ ...refunded, receipts: [] }, kind)).toEqual([
            MessageKind.OrderCancelled,
            kind,
        ]);
    });
});

describe('the way of a message', () => {
    const phone = { email: null, phone: '+31200000011' };

    it('is mail when there is an address', () => {
        const both = { ...phone, email: 'klant@example.test' };
        expect(wayOf(MessageKind.OrderReady, both, true)).toBe(
            MessageChannel.Email,
        );
    });

    it.each([
        [MessageKind.OrderConfirmed, MessageChannel.Sms],
        [MessageKind.OrderReady, MessageChannel.Sms],
        [MessageKind.OrderCancelled, MessageChannel.Sms],
        [MessageKind.OrderUnpaid, MessageChannel.Sms],
        [MessageKind.OrderNote, MessageChannel.Sms],
        [MessageKind.OrderDetails, null],
        [MessageKind.PaymentLink, null],
        [MessageKind.Receipt, null],
    ] as const)('of %s without an address is %s', (kind, way) => {
        expect(wayOf(kind, phone, true)).toBe(way);
    });

    it('is not there when SMS is off or the number is wrong', () => {
        const kind = MessageKind.OrderReady;
        expect(wayOf(kind, phone, false)).toBeNull();
        expect(wayOf(kind, { email: null, phone: null }, true)).toBeNull();
    });
});
