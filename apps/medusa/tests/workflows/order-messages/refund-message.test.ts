import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { RefundPurpose, RefundState } from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import {
    receiptAddress,
    refundMessage,
    refundOfReceipt,
    type SavedRefund,
} from '~/workflows/order-messages/refund-message';

const PAID = { chargedBackCents: 0, paidCents: 2500 };
const AT = new Date('2027-01-09T12:00:00.000Z');

function later(milliseconds: number): Date {
    return new Date(AT.getTime() + milliseconds);
}

function refund(changes: Partial<SavedRefund> = {}): SavedRefund {
    return {
        amount_cents: 1000,
        id: 'refrec_1',
        purpose: RefundPurpose.Order,
        requested_at: AT,
        state: RefundState.AtMollie,
        ...changes,
    };
}

describe('the mail of a refund', () => {
    it('is about a part when money is left', () => {
        expect(refundMessage([refund()], 'refrec_1', PAID)).toEqual({
            actionId: 'refrec_1',
            amountCents: 1000,
            changed: false,
            kind: MessageKind.OrderPartRefunded,
            refundedEarlierCents: 0,
        });
    });

    it('is one for a refund that is divided over two payments', () => {
        const refunds = [
            refund({ amount_cents: 1500 }),
            refund({ id: 'refrec_2' }),
        ];
        const first = refundMessage(refunds, 'refrec_1', PAID);
        expect(first).toMatchObject({
            actionId: 'refrec_1',
            amountCents: 2500,
            kind: MessageKind.OrderRefunded,
        });
        expect(refundMessage(refunds, 'refrec_2', PAID)).toEqual(first);
    });

    it.each([RefundState.Requested, RefundState.Waiting])(
        'waits while a part of the action is %s',
        (state) => {
            const refunds = [refund(), refund({ id: 'refrec_2', state })];
            expect(refundMessage(refunds, 'refrec_1', PAID)).toBeNull();
        },
    );

    it('is not there for a refused refund', () => {
        const refunds = [refund({ state: RefundState.Failed })];
        expect(refundMessage(refunds, 'refrec_1', PAID)).toBeNull();
    });

    it('names only the part that was accepted', () => {
        const refunds = [
            refund(),
            refund({ id: 'refrec_2', state: RefundState.Failed }),
        ];
        expect(refundMessage(refunds, 'refrec_1', PAID)).toMatchObject({
            amountCents: 1000,
        });
    });

    it('stays about a part after a later refund of the rest', () => {
        const refunds = [
            refund(),
            refund({
                amount_cents: 1500,
                id: 'refrec_2',
                requested_at: later(60_000),
            }),
        ];
        expect(refundMessage(refunds, 'refrec_1', PAID)?.kind).toBe(
            MessageKind.OrderPartRefunded,
        );
        expect(refundMessage(refunds, 'refrec_2', PAID)).toMatchObject({
            actionId: 'refrec_2',
            kind: MessageKind.OrderRefunded,
        });
    });

    it('is another one for a new try after a refusal', () => {
        const refunds = [
            refund({ state: RefundState.Failed }),
            refund({ id: 'refrec_2', requested_at: later(1) }),
        ];
        expect(refundMessage(refunds, 'refrec_2', PAID)?.actionId).toBe(
            'refrec_2',
        );
    });

    it('says that the order was changed for a difference', () => {
        const refunds = [refund({ purpose: RefundPurpose.Difference })];
        expect(
            refundMessage(refunds, 'refrec_1', { ...PAID, paidCents: 1000 }),
        ).toMatchObject({
            changed: true,
            kind: MessageKind.OrderPartRefunded,
        });
    });

    it('names a difference by itself after an earlier refund', () => {
        const refunds = [
            refund({ amount_cents: 500 }),
            refund({
                amount_cents: 100,
                id: 'refrec_2',
                state: RefundState.Waiting,
            }),
            refund({
                amount_cents: 750,
                id: 'refrec_3',
                purpose: RefundPurpose.Difference,
                requested_at: later(60_000),
            }),
        ];
        expect(
            refundMessage(refunds, 'refrec_3', { ...PAID, paidCents: 2000 }),
        ).toEqual({
            actionId: 'refrec_3',
            amountCents: 750,
            changed: true,
            kind: MessageKind.OrderPartRefunded,
            refundedEarlierCents: 500,
        });
        expect(refundOfReceipt(refunds, 'refrec_3')).toEqual({
            changed: true,
            refundedEarlierCents: 500,
        });
    });

    it('does not count a difference as refunded earlier', () => {
        const refunds = [
            refund({ purpose: RefundPurpose.Difference }),
            refund({ id: 'refrec_2', requested_at: later(60_000) }),
        ];
        expect(refundMessage(refunds, 'refrec_2', PAID)).toMatchObject({
            changed: false,
            refundedEarlierCents: 0,
        });
        expect(refundOfReceipt(refunds, 'refrec_2')).toEqual({
            changed: false,
            refundedEarlierCents: 0,
        });
    });

    it('is not there for a refund that is not of the sale', () => {
        expect(refundMessage([], 'refrec_1', PAID)).toBeNull();
    });
});

describe('the address of a refund receipt', () => {
    it('keeps the key of the order and names the receipt', () => {
        expect(
            receiptAddress(
                '/afrekenen/bestelling-ontvangen/1042/?code=a%2Bb',
                'doc_1',
            ),
        ).toBe(
            '/afrekenen/bestelling-ontvangen/1042/bon/?code=a%2Bb&document=doc_1',
        );
    });
});
