import { describe, expect, it } from 'vitest';

import {
    ALWAYS_MAILED,
    MAIL_MONTHS,
    MailMonth,
    MAILS_PER_MONTH,
    PART_OF_MAIL,
} from '../src/mail-month.ts';
import { MessageKind } from '../src/values/message-kinds.ts';

const { Accounts, All, Reviews, Shop, Strangers } = MailMonth;

describe('the mails of a month', () => {
    it('leave a fifth for orders when every other part is full', () => {
        expect(
            MAIL_MONTHS[Accounts] +
                MAIL_MONTHS[Reviews] +
                MAIL_MONTHS[Shop] +
                MAIL_MONTHS[Strangers],
        ).toBe(MAIL_MONTHS[All]);
    });

    it('give what visitors ask for at most half', () => {
        expect(
            MAIL_MONTHS[Accounts] + MAIL_MONTHS[Strangers],
        ).toBeLessThanOrEqual(MAILS_PER_MONTH / 2);
    });

    it('warn at four fifths', () => {
        expect(MAIL_MONTHS[All]).toBe(MAILS_PER_MONTH * 0.8);
    });

    it('never hold back what is about an order', () => {
        for (const kind of [
            MessageKind.OrderConfirmed,
            MessageKind.OrderReady,
            MessageKind.OrderCancelled,
            MessageKind.PaymentLink,
            MessageKind.OrderRefunded,
            MessageKind.Receipt,
            MessageKind.ShopOrderNew,
            MessageKind.ShopRefundFailed,
        ]) {
            expect(PART_OF_MAIL[kind]).toBeNull();
        }
    });

    it('count a request for a review apart from orders', () => {
        expect(PART_OF_MAIL[MessageKind.ReviewRequest]).toBe(Reviews);
    });

    it('count what always goes', () => {
        for (const kind of ALWAYS_MAILED) {
            expect(PART_OF_MAIL[kind]).toBe(Accounts);
        }
    });
});
