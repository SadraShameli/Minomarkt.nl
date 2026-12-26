import { createElement } from 'react';
import { describe, expect, it } from 'vitest';
import * as z from 'zod';

import {
    AlertKind,
    ChatTopic,
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';

import {
    ChatAudience,
    defineChatMessage,
    defineMessage,
    type MailMessage,
    MessageGroup,
    type PresentState,
    type ShopDetails,
    type SmsMessage,
} from '../src/define.ts';
import { makeRegistry } from '../src/registry.ts';
import { renderMail } from '../src/render.tsx';

const shop: ShopDetails = {
    name: 'Voorbeeldwinkel',
    logoUrl: null,
    phone: '',
    email: 'winkel@example.test',
    kvk: '',
    address: { street: '', postcode: '', city: '' },
    siteUrl: 'https://example.test',
    dashboardUrl: 'https://dashboard.example.test',
};

const values = z.object({ number: z.string() });

const cancelledMail = defineMessage({
    kind: MessageKind.OrderCancelled,
    channel: MessageChannel.Email,
    group: MessageGroup.Orders,
    label: 'Geannuleerd',
    startsOn: true,
    values,
    subject: ({ number }, { name }) => `[${name}] Bestelling #${number}`,
    body: ({ number }) =>
        createElement('p', null, `Bestelling ${number} is geannuleerd.`),
    headers: ({ number }) => ({ 'X-Order': number }),
    isStillUseful: (_, { order }) => order?.state === OrderState.Cancelled,
});

const readySms = defineMessage({
    kind: MessageKind.OrderReadySms,
    channel: MessageChannel.Sms,
    group: MessageGroup.Sms,
    label: 'Klaar om op te halen',
    startsOn: true,
    values,
    text: ({ number }, { name }) => `Bestelling ${number} bij ${name}`,
    isStillUseful: () => true,
});

const cancelledAlert = defineChatMessage({
    kind: AlertKind.OrderCancelled,
    label: 'Bestelling geannuleerd',
    startsOn: true,
    topic: ChatTopic.Orders,
    audience: ChatAudience.Everyone,
    isSilent: false,
    isProtected: false,
    values,
    text: ({ number }) => `Bestelling ${number} is geannuleerd.`,
    buttons: (_, { dashboardUrl }) => [
        [{ text: 'Open in het dashboard', url: dashboardUrl }],
    ],
    isStillUseful: () => true,
});

const present = (state: OrderState): PresentState => ({
    now: new Date('2027-01-09T16:00:00Z'),
    order: { state, pickupStartsAt: null },
});

describe('makeRegistry', () => {
    it('finds a message by its kind', () => {
        const registry = makeRegistry<MailMessage | SmsMessage>([
            cancelledMail,
            readySms,
        ]);
        expect(registry.find(MessageKind.OrderReadySms)).toBe(readySms);
    });

    it('refuses two entries for one kind', () => {
        expect(() => makeRegistry([cancelledMail, cancelledMail])).toThrow(
            'order_cancelled',
        );
        expect(() => makeRegistry([cancelledAlert, cancelledAlert])).toThrow(
            'order_cancelled',
        );
    });

    it('refuses a kind without a message', () => {
        const registry = makeRegistry([cancelledMail]);
        expect(() => registry.find(MessageKind.OrderReady)).toThrow(
            'order_ready',
        );
    });
});

describe('a defined message', () => {
    it.each([cancelledMail, readySms, cancelledAlert])(
        'refuses wrong values for $channel',
        (message) => {
            expect(() => message.write({ number: 7 }, shop)).toThrow(
                z.ZodError,
            );
        },
    );

    it('writes an SMS', () => {
        expect(readySms.write({ number: '1042' }, shop)).toBe(
            'Bestelling 1042 bij Voorbeeldwinkel',
        );
    });

    it('writes a chat message with its buttons', () => {
        expect(cancelledAlert.write({ number: '1042' }, shop)).toEqual({
            text: 'Bestelling 1042 is geannuleerd.',
            buttons: [
                [{ text: 'Open in het dashboard', url: shop.dashboardUrl }],
            ],
        });
    });

    it('is no longer useful when the order left the state', () => {
        const isUseful = (state: OrderState) =>
            cancelledMail.isStillUseful({ number: '1042' }, present(state));
        expect(isUseful(OrderState.Cancelled)).toBe(true);
        expect(isUseful(OrderState.Received)).toBe(false);
    });
});

describe('renderMail', () => {
    it('gives subject, HTML, plain text and headers', async () => {
        const mail = await renderMail(cancelledMail, { number: '1042' }, shop);
        expect(mail.subject).toBe('[Voorbeeldwinkel] Bestelling #1042');
        expect(mail.html).toContain('<p>Bestelling 1042 is geannuleerd.</p>');
        expect(mail.text).toBe('Bestelling 1042 is geannuleerd.');
        expect(mail.headers).toEqual({ 'X-Order': '1042' });
    });
});
