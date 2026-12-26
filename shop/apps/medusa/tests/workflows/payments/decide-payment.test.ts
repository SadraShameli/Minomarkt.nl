import {
    OrderState,
    PaymentOutcome,
    PaymentState,
} from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import {
    decidePayment,
    PaymentDecision,
    type PaymentFacts,
} from '../../../src/workflows/payments/decide-payment.ts';

const PAID = {
    status: PaymentState.Paid,
    amountCents: 2500,
    currency: 'EUR',
};

function decide(changes: Partial<PaymentFacts> = {}) {
    return decidePayment({
        outcome: PaymentOutcome.None,
        wasReplaced: false,
        attemptCents: 2500,
        payment: PAID,
        orderState: OrderState.WaitingForPayment,
        openCents: 2500,
        reversedCents: 0,
        ...changes,
    });
}

describe('a paid payment', () => {
    it.each([
        [OrderState.WaitingForPayment, PaymentDecision.Receive],
        [OrderState.PaymentExpired, PaymentDecision.Receive],
        [OrderState.Received, PaymentDecision.Book],
        [OrderState.Preparing, PaymentDecision.Book],
        [OrderState.Ready, PaymentDecision.Book],
        [OrderState.CancelRequested, PaymentDecision.BookForCancel],
        [OrderState.Cancelled, PaymentDecision.PayBack],
    ])('for an order in %s: %s', (orderState, decision) => {
        expect(decide({ orderState })).toBe(decision);
    });

    it('books an older attempt when it is the first to be paid', () => {
        expect(decide({ wasReplaced: true })).toBe(PaymentDecision.Receive);
    });

    it('books an open difference (11)', () => {
        const difference = {
            attemptCents: 550,
            openCents: 550,
            orderState: OrderState.Received,
            payment: { ...PAID, amountCents: 550 },
        };
        expect(decide(difference)).toBe(PaymentDecision.Book);
        expect(
            decide({ ...difference, orderState: OrderState.PickedUp }),
        ).toBe(PaymentDecision.Book);
    });

    it('sells again what was reversed (34)', () => {
        expect(
            decide({
                orderState: OrderState.NotPickedUp,
                openCents: 0,
                reversedCents: 2500,
            }),
        ).toBe(PaymentDecision.SellAgain);
    });

    it.each([
        OrderState.Received,
        OrderState.PickedUp,
        OrderState.NotPickedUp,
        OrderState.CancelRequested,
    ])('goes back when nothing is open in %s (3)', (orderState) => {
        expect(decide({ orderState, openCents: 0 })).toBe(
            PaymentDecision.PayBack,
        );
    });

    it('goes back when it is the old amount of a replaced one', () => {
        expect(decide({ wasReplaced: true, openCents: 1950 })).toBe(
            PaymentDecision.PayBack,
        );
    });

    it.each([
        ['less than asked (45)', { payment: { ...PAID, amountCents: 2000 } }],
        ['another currency', { payment: { ...PAID, currency: 'USD' } }],
        ['another open amount', { openCents: 3050 }],
    ])('is only shown with %s', (_name, changes) => {
        expect(decide(changes)).toBe(PaymentDecision.Show);
    });

    it.each([
        PaymentOutcome.Booked,
        PaymentOutcome.PaidBack,
        PaymentOutcome.Shown,
    ])('changes nothing the second time, after %s (39)', (outcome) => {
        expect(decide({ outcome })).toBe(PaymentDecision.Nothing);
    });
});

describe('a payment that is not paid', () => {
    it.each([
        [PaymentState.Failed, PaymentDecision.Failed],
        [PaymentState.Canceled, PaymentDecision.Ended],
        [PaymentState.Expired, PaymentDecision.Ended],
        [PaymentState.Open, PaymentDecision.Nothing],
        [PaymentState.Pending, PaymentDecision.Wait],
    ])('%s gives %s', (status, decision) => {
        expect(decide({ payment: { ...PAID, status } })).toBe(decision);
    });

    it('leaves a cash order alone while the bank is busy', () => {
        expect(
            decide({
                orderState: OrderState.Received,
                payment: { ...PAID, status: PaymentState.Pending },
            }),
        ).toBe(PaymentDecision.Nothing);
    });
});
