import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import {
    OrderState,
    PayMethod,
    RefundWay,
} from '@minomarkt/shared/values/order';
import { describe, expect, it, vi } from 'vitest';

import { moneyBackText } from '~/workflows/staff-orders/change-text';
import {
    CancelManyBody,
    messageText,
    paidText,
} from '~/workflows/staff-orders/confirm-cancel';

vi.mock('~/workflows/orders/whole-order', () => ({
    withMoneyFirst: (_orderId: string, steps: () => unknown) => steps(),
    withWholeOrder: (_orderId: string, steps: () => unknown) => steps(),
}));
vi.mock('~/workflows/messages/raise-alert', () => ({
    raiseAlert: vi.fn(),
    raiseAlertAlone: vi.fn(),
}));
vi.mock('~/workflows/messages/queue-message', () => ({
    MESSAGE_OFF: 'off',
    queueMessage: vi.fn(() => ({ config: vi.fn() })),
}));

const ALL_ON = {
    [MessageKind.OrderCancelled]: true,
    [MessageKind.OrderCancelledSms]: true,
    [MessageKind.OrderUnpaid]: true,
};
const contact = { firstName: 'Noor', lastName: '', phone: '0612345678' };
const received = {
    contact: { ...contact, email: 'noor@example.test' },
    receivedAt: '2027-01-09T10:00:00.000Z',
    state: OrderState.Received,
};

describe('messageText', () => {
    it.each([
        ['mail', received, ALL_ON, 'e-mail'],
        [
            'SMS without an address',
            { ...received, contact: { ...contact, email: null } },
            ALL_ON,
            'sms',
        ],
        [
            'SMS when only the mail is off',
            { ...received, contact: { ...contact, email: null } },
            { [MessageKind.OrderCancelledSms]: true },
            'sms',
        ],
        [
            'no SMS to a customer with an address',
            received,
            { [MessageKind.OrderCancelledSms]: true },
            'geen bericht',
        ],
        ['nothing when it is off', received, {}, 'geen bericht'],
        [
            'nothing new after it expired',
            { ...received, receivedAt: null, state: OrderState.PaymentExpired },
            ALL_ON,
            'al bericht',
        ],
    ])('names %s', (_, order, kinds, words) => {
        expect(messageText(order, kinds, true)).toContain(words);
    });
});

describe('the money in the question', () => {
    it('looks at the payments, not at the chosen way', () => {
        const paid = { method: PayMethod.Ideal, openCents: 0, paidCents: 550 };
        expect(paidText({ ...paid, payments: [] })).toBe(
            'betaald in de winkel',
        );
        expect(
            paidText({ ...paid, openCents: 550, paidCents: 0, payments: [] }),
        ).toBe('nog niet betaald');
    });

    it('adds up per way', () => {
        const online = {
            amountCents: 3100,
            method: PayMethod.Ideal,
            way: RefundWay.Online,
        };
        const byHand = {
            amountCents: 1850,
            method: null,
            way: RefundWay.ByHand,
        };
        const text = moneyBackText([online, byHand, online]).replaceAll(
            '\u00A0',
            ' ',
        );
        expect(text).toBe('€62,00 via iDEAL, €18,50 zelf teruggeven');
    });
});

describe('CancelManyBody', () => {
    const orders = (count: number) =>
        Array.from({ length: count }, (_, place) => ({
            orderId: `order_${place}`,
        }));

    it('takes at most 50 orders, each once', () => {
        const isGood = (list: unknown) =>
            CancelManyBody.safeParse({ orders: list }).success;
        expect(isGood(orders(50))).toBe(true);
        expect(isGood(orders(51))).toBe(false);
        expect(isGood([])).toBe(false);
        expect(isGood([...orders(1), ...orders(1)])).toBe(false);
    });
});
