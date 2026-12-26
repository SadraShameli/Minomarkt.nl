import { describe, expect, it } from 'vitest';

import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';

import { MESSAGES } from '../../../src/registry.ts';
import { sampleValues, writtenMail } from '../../written.ts';

const ROWS = [
    [
        MessageKind.OrderCancelled,
        'Gewoon',
        'Bestelling #1042 geannuleerd',
        'Je bestelling 1042 is geannuleerd. Heb je vragen?',
    ],
    [
        MessageKind.OrderCancelledShort,
        'Gewoon',
        'Bestelling #1042 geannuleerd',
        'We laten je weten dat je bestelling #1042 is geannuleerd.',
    ],
    [
        MessageKind.OrderUnpaid,
        'Moment nog vrij',
        'Betaling niet gelukt, bestelling #1042 geannuleerd',
        'Er is niets afgeschreven.',
    ],
    [
        MessageKind.OrderOnHold,
        'Gewoon',
        'Bestelling #1042 wacht op je betaling',
        'verwerken deze zodra de betaling is bevestigd',
    ],
    [
        MessageKind.PaymentFailed,
        'Gewoon',
        'Betaling voor bestelling #1042 mislukt',
        'Helaas is de betaling voor je bestelling mislukt.',
    ],
    [
        MessageKind.PaymentLink,
        'Nieuwe bestelling',
        'Betaallink voor bestelling #1042',
        'Er is een bestelling voor je aangemaakt.',
    ],
    [
        MessageKind.PaymentLink,
        'Na een wijziging',
        'Betaallink voor bestelling #1042',
        'Betaal het verschil via onderstaande link of bij het afhalen:',
    ],
    [
        MessageKind.PaymentReturned,
        'Gewoon',
        'We betalen € 28,30 aan je terug',
        'We kregen een betaling te veel van je. € 28,30 gaat terug naar je rekening.',
    ],
    [
        MessageKind.OrderRefunded,
        'Met bon',
        'Bestelling #1042 terugbetaald',
        'Je bestelling is terugbetaald.',
    ],
    [
        MessageKind.OrderPartRefunded,
        'Een gerecht',
        'Bestelling #1042 gedeeltelijk terugbetaald',
        'Je bestelling is gedeeltelijk terugbetaald.',
    ],
    [
        MessageKind.OrderPartRefunded,
        'Na een wijziging',
        'Bestelling #1042 gedeeltelijk terugbetaald',
        'Het verschil van € 3,50 gaat naar je terug.',
    ],
] as const;

const PAY_LINK =
    'https://example.test/afrekenen/order-pay/1042/?key=voorbeeld';

function plain(text: string): string {
    return text.replaceAll('\u00A0', ' ');
}

describe('mails about paying, cancelling and money back', () => {
    it.each(ROWS)('%s, %s', async (kind, name, subject, words) => {
        const mail = await writtenMail(kind, name);
        expect(plain(mail.subject)).toBe(`[Voorbeeldwinkel] ${subject}`);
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

    it('links to the refund receipt only when it exists', async () => {
        const words = 'Bekijk de bon van je terugbetaling';
        const withReceipt = await writtenMail(
            MessageKind.OrderRefunded,
            'Met bon',
        );
        const without = await writtenMail(
            MessageKind.OrderRefunded,
            'Zonder bon',
        );
        expect(withReceipt.text).toContain(words);
        expect(without.text).not.toContain(words);
    });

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
