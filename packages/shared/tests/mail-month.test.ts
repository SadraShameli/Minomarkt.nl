import { describe, expect, it } from 'vitest';

import {
    MAIL_MONTHS,
    MailMonth,
    MAILS_PER_MONTH,
    PART_OF_MAIL,
} from '../src/mail-month.ts';
import { MessageKind } from '../src/values/message-kinds.ts';

const { Accounts, All, Shop, Strangers } = MailMonth;

describe('the mails of a month', () => {
    it('leave a third for orders when every other part is full', () => {
        const others =
            MAIL_MONTHS[Accounts] + MAIL_MONTHS[Strangers] + MAIL_MONTHS[Shop];
        expect(MAILS_PER_MONTH - others).toBeGreaterThanOrEqual(100);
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
});
