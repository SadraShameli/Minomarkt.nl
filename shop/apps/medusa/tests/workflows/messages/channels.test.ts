import { MESSAGES } from '@minomarkt/emails';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { describe, expect, it } from 'vitest';

import {
    chooseChannel,
    hasSmsKind,
    SMS_WITHOUT_ADDRESS,
    usableOf,
} from '../../../src/workflows/messages/channels.ts';

const EMAIL = 'anna@example.test';
const PHONE = '+31612345678';

const BOTH = { email: EMAIL, phone: PHONE };

function routeOf(
    kind: Exclude<MessageKind, typeof MessageKind.StaffLog>,
    contact: { email: string | null; phone: string | null },
    isBlocked = false,
) {
    const sms = hasSmsKind(kind)
        ? MESSAGES.find(SMS_WITHOUT_ADDRESS[kind])
        : null;
    const { message, receiver } = chooseChannel(
        MESSAGES.find(kind),
        sms?.channel === 'sms' ? sms : null,
        usableOf(contact, isBlocked),
    );
    return { channel: message.channel, kind: message.kind, receiver };
}

describe('a kind with only a mail', () => {
    it('goes by mail to a usable address', () => {
        expect(routeOf(MessageKind.OrderReady, BOTH)).toEqual({
            channel: 'email',
            kind: 'order_ready',
            receiver: EMAIL,
        });
    });

    it.each([
        ['without an address', { email: null, phone: PHONE }, false],
        ['with an empty address', { email: '  ', phone: PHONE }, false],
        ['with a blocked address', BOTH, true],
    ])('goes nowhere %s', (_name, contact, isBlocked) => {
        expect(routeOf(MessageKind.OrderReady, contact, isBlocked)).toEqual({
            channel: 'email',
            kind: 'order_ready',
            receiver: null,
        });
    });
});

describe.each([
    [MessageKind.OrderConfirmed, MessageKind.OrderConfirmedSms],
    [MessageKind.OrderCancelled, MessageKind.OrderCancelledSms],
    [MessageKind.OrderUnpaid, MessageKind.OrderCancelledSms],
    [MessageKind.OrderNote, MessageKind.OrderNoteSms],
])('%s, with an SMS for who has no address', (kind, smsKind) => {
    it('goes by mail to a usable address', () => {
        expect(routeOf(kind, BOTH)).toMatchObject({
            channel: 'email',
            kind,
            receiver: EMAIL,
        });
    });

    it.each([
        ['without an address', { email: null, phone: PHONE }, false],
        ['with a blocked address', BOTH, true],
    ])('goes by SMS %s', (_name, contact, isBlocked) => {
        expect(routeOf(kind, contact, isBlocked)).toEqual({
            channel: 'sms',
            kind: smsKind,
            receiver: PHONE,
        });
    });

    it('says that nothing works without both', () => {
        expect(routeOf(kind, { email: null, phone: '12' })).toEqual({
            channel: 'sms',
            kind: smsKind,
            receiver: null,
        });
    });
});

describe.each([MessageKind.OrderReadySms, MessageKind.OrderDelayedSms])(
    '%s, for everyone',
    (kind) => {
        it('goes by SMS, also next to an address', () => {
            expect(routeOf(kind, { email: EMAIL, phone: '0612345678' })).toEqual(
                { channel: 'sms', kind, receiver: PHONE },
            );
        });
    },
);
