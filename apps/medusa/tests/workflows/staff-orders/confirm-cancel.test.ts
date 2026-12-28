import type { OrderForStaff } from '@minomarkt/shared/shapes/order';
import {
    MessageChannel,
    MessageKind,
    MessageState,
} from '@minomarkt/shared/values/message-kinds';
import {
    HistoryKind,
    OrderState,
    PayMethod,
    RefundWay,
} from '@minomarkt/shared/values/order';
import { Channel } from '@minomarkt/shared/values/people';
import { describe, expect, it, vi } from 'vitest';

import { moneyBackText } from '~/workflows/staff-orders/change-text';
import {
    callLines,
    CancelManyBody,
    customerToCall,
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
const received = {
    history: [],
    messagesBy: MessageChannel.Email,
    receivedAt: '2027-01-09T10:00:00.000Z',
    state: OrderState.Received,
};
const bySms = { ...received, messagesBy: MessageChannel.Sms };
const nobody = { ...received, messagesBy: null };
const expired = {
    ...received,
    receivedAt: null,
    state: OrderState.PaymentExpired,
};

function told(
    state: MessageState,
    message: MessageKind = MessageKind.OrderUnpaid,
): OrderForStaff['history'][number] {
    return {
        at: '2027-01-09T10:15:00.000Z',
        by: MessageChannel.Email,
        channel: Channel.System,
        kind: HistoryKind.Message,
        message,
        person: null,
        result: null,
        state,
    };
}

const ALREADY = 'De klant kreeg al bericht dat de bestelling niet is betaald.';
const MAIL = 'De klant krijgt hierover een e-mail.';
const NOTHING = 'De klant krijgt geen bericht. Bel de klant zelf.';
const SMS = 'De klant krijgt hierover een sms.';

describe('messageText', () => {
    it.each([
        ['a mail', received, ALL_ON, MAIL],
        [
            'the short mail',
            received,
            { [MessageKind.OrderCancelledShort]: true },
            MAIL,
        ],
        ['an SMS', bySms, ALL_ON, SMS],
        [
            'an SMS when only the mail is off',
            bySms,
            { [MessageKind.OrderCancelledSms]: true },
            SMS,
        ],
        [
            'no SMS to a customer with an address',
            received,
            { [MessageKind.OrderCancelledSms]: true },
            NOTHING,
        ],
        ['nothing when it is off', received, {}, NOTHING],
        ['nothing to who cannot be reached', nobody, ALL_ON, NOTHING],
    ])('names %s', (_, order, kinds, words) => {
        expect(messageText(order, kinds)).toBe(words);
    });

    it.each([
        ['was sent', [told(MessageState.Sent)], ALREADY],
        ['is on its way', [told(MessageState.Open)], ALREADY],
        ['had no address', [told(MessageState.NotNeeded)], NOTHING],
        ['did not arrive', [told(MessageState.Failed)], NOTHING],
        [
            'went out the second time',
            [told(MessageState.Sent), told(MessageState.NotNeeded)],
            ALREADY,
        ],
        [
            'did not arrive the second time',
            [told(MessageState.Failed), told(MessageState.Sent)],
            NOTHING,
        ],
        ['was never made', [], MAIL],
        [
            'was another one',
            [told(MessageState.Sent, MessageKind.PaymentFailed)],
            MAIL,
        ],
    ])('after an expired payment, its message %s', (_, history, words) => {
        expect(messageText({ ...expired, history }, ALL_ON)).toBe(words);
    });

    it('asks to call after an expired payment without an address', () => {
        const order = {
            ...expired,
            history: [told(MessageState.Sent)],
            messagesBy: null,
        };
        expect(messageText(order, ALL_ON)).toBe(NOTHING);
    });
});

describe('who must be called', () => {
    const contact = {
        email: 'noor@example.test',
        firstName: 'Noor',
        lastName: 'Voorbeeld',
        phone: '0612345678',
    };
    const NOOR = { name: 'Noor Voorbeeld', phone: '0612345678' };

    it('is the customer who gets no message, and no other', () => {
        expect(customerToCall({ ...nobody, contact }, ALL_ON)).toEqual(NOOR);
        expect(customerToCall({ ...received, contact }, {})).toEqual(NOOR);
        expect(customerToCall({ ...received, contact }, ALL_ON)).toBeNull();
        expect(customerToCall({ ...bySms, contact }, ALL_ON)).toBeNull();
    });

    it('stands in the question with number, name and phone', () => {
        const noor = { ...NOOR, number: '1042' };
        expect(callLines([])).toEqual([]);
        expect(callLines([noor])).toEqual([
            'Deze klant krijgt geen bericht. Bel de klant zelf:',
            expect.stringMatching(/^#1042 · .*Noor Voorbeeld.* · 0612345678$/),
        ]);
        expect(
            callLines([noor, { name: '', number: '1043', phone: '' }]),
        ).toEqual([
            'Deze klanten krijgen geen bericht. Bel ze zelf:',
            expect.stringContaining('#1042'),
            '#1043 · zonder naam · geen telefoonnummer',
        ]);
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
