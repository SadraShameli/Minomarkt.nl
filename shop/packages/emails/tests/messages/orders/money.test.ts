import { describe, expect, it } from 'vitest';

import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';

import { MESSAGES } from '@minomarkt/emails/registry';
import { sampleValues, writtenMail } from '@minomarkt/emails/tests/written';

const ROWS = [
    [
        MessageKind.OrderCancelled,
        'Gewoon',
        '[Voorbeeldwinkel] Bestelling #1042 geannuleerd',
        'Je bestelling 1042 is geannuleerd. Heb je vragen?',
    ],
    [
        MessageKind.OrderCancelledShort,
        'Gewoon',
        '[Voorbeeldwinkel]: Je bestelling met nr. 1042 is geannuleerd',
        'We laten je weten dat je bestelling #1042 is geannuleerd.',
    ],
    [
        MessageKind.OrderUnpaid,
        'Moment nog vrij',
        '[Voorbeeldwinkel] Betaling niet gelukt, bestelling #1042 geannuleerd',
        'Er is niets afgeschreven.',
    ],
    [
        MessageKind.OrderOnHold,
        'Gewoon',
        'Je bestelling bij Voorbeeldwinkel is ontvangen!',
        'verwerken deze zodra de betaling is bevestigd',
    ],
    [
        MessageKind.PaymentFailed,
        'Gewoon',
        'Je bestelling op Voorbeeldwinkel is mislukt',
        'Helaas is de betaling voor je bestelling mislukt.',
    ],
    [
        MessageKind.PaymentLink,
        'Nieuwe bestelling',
        'Details voor bestelling #1042 op Voorbeeldwinkel',
        'Er is een bestelling voor je aangemaakt.',
    ],
    [
        MessageKind.PaymentLink,
        'Na een wijziging',
        'Details voor bestelling #1042 op Voorbeeldwinkel',
        'Betaal het verschil via onderstaande link of bij het afhalen:',
    ],
    [
        MessageKind.PaymentReturned,
        'Gewoon',
        '[Voorbeeldwinkel] We betalen €28,30 aan je terug',
        'We kregen een betaling te veel van je. €28,30 gaat terug naar je rekening.',
    ],
    [
        MessageKind.OrderRefunded,
        'Gewoon',
        'Je bestelling #1042 bij Voorbeeldwinkel is terugbetaald',
        'Je bestelling is terugbetaald.',
    ],
    [
        MessageKind.OrderPartRefunded,
        'Een gerecht',
        'Je bestelling #1042 bij Voorbeeldwinkel is gedeeltelijk terugbetaald',
        'Je bestelling is gedeeltelijk terugbetaald.',
    ],
    [
        MessageKind.OrderPartRefunded,
        'Na een wijziging',
        'Je bestelling #1042 bij Voorbeeldwinkel is gedeeltelijk terugbetaald',
        'Het verschil van €3,50 gaat naar je terug.',
    ],
] as const;

const PAY_LINK =
    'https://example.test/afrekenen/order-pay/1042/?key=voorbeeld';

function plain(text: string): string {
    return text.replaceAll('\u00A0', ' ');
}

describe('mails about paying, cancelling and money back', () => {
    it.each([
        [MessageKind.OrderCancelledShort, true],
        [MessageKind.OrderNote, true],
        [MessageKind.OrderOnHold, true],
        [MessageKind.OrderPartRefunded, true],
        [MessageKind.OrderRefunded, true],
        [MessageKind.PaymentFailed, true],
        [MessageKind.PaymentLink, true],
        [MessageKind.OrderCancelled, false],
        [MessageKind.OrderReminder, false],
        [MessageKind.OrderUnpaid, false],
    ])('%s shows who ordered: %s', async (kind, isShown) => {
        const { text } = await writtenMail(kind);
        expect(/factuuradres/i.test(text)).toBe(isShown);
    });

    it.each([
        MessageKind.OrderDetails,
        MessageKind.OrderFinished,
        MessageKind.OrderNote,
        MessageKind.OrderOnHold,
        MessageKind.OrderPartRefunded,
        MessageKind.OrderReceivedShort,
        MessageKind.OrderRefunded,
        MessageKind.PaymentFailed,
        MessageKind.PaymentLink,
    ])('%s says where to find help', async (kind) => {
        const { text } = await writtenMail(kind);
        expect(text).toContain('Als je hulp nodig hebt met je bestelling');
    });

    it.each(ROWS)('%s, %s', async (kind, name, subject, words) => {
        const mail = await writtenMail(kind, name);
        expect(plain(mail.subject)).toBe(subject);
        expect(plain(mail.text)).toContain(words);
    });

    it.each([
        [MessageKind.PaymentFailed, 'Gewoon'],
        [MessageKind.PaymentLink, 'Nieuwe bestelling'],
        [MessageKind.OrderUnpaid, 'Moment nog vrij'],
    ] as const)('%s, %s: has the link to pay', async (kind, name) => {
        expect((await writtenMail(kind, name)).text).toContain(PAY_LINK);
    });

    it('offers no payment when the pickup time is gone', async () => {
        const { text } = await writtenMail(
            MessageKind.OrderUnpaid,
            'Moment niet meer vrij',
        );
        expect(text).not.toContain('order-pay');
        expect(text).toContain('Bestel dit opnieuw');
    });

    it.each([MessageKind.OrderRefunded, MessageKind.OrderPartRefunded])(
        '%s links to the order for the receipt, never to the receipt',
        async (kind) => {
            const { text } = await writtenMail(kind);
            expect(text).toContain(
                'Bekijk je bestelling https://example.test/afrekenen/order-received/1042/?key=voorbeeld',
            );
            expect(text).not.toContain('/bon/');
        },
    );

    it.each([
        [MessageKind.PaymentFailed, OrderState.WaitingForPayment, true],
        [MessageKind.PaymentFailed, OrderState.Received, false],
        [MessageKind.OrderOnHold, OrderState.Received, false],
        [MessageKind.OrderUnpaid, OrderState.Received, false],
        [MessageKind.OrderUnpaid, OrderState.Cancelled, true],
        [MessageKind.OrderRefunded, OrderState.PickedUp, true],
    ])('%s for an order that is %s: %s', (kind, state, isUseful) => {
        expect(
            MESSAGES.find(kind).isStillUseful(sampleValues(kind), {
                now: new Date('2027-01-09T15:00:00.000Z'),
                order: { pickupStartsAt: null, state },
            }),
        ).toBe(isUseful);
    });
});
