import { describe, expect, it } from 'vitest';

import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';

import { MESSAGES } from '@minomarkt/emails/registry';
import { sampleValues, writtenMail } from '@minomarkt/emails/tests/written';

const ROWS = [
    [
        MessageKind.OrderConfirmed,
        'Online betaald',
        '[Voorbeeldwinkel] Bestelling #1042 ontvangen, klaar op zaterdag 9 januari · 18:00–18:15',
        'Bedankt voor je bestelling bij Voorbeeldwinkel. We hebben deze ontvangen en gaan ermee aan de slag.',
    ],
    [
        MessageKind.OrderConfirmed,
        'Contant',
        '[Voorbeeldwinkel] Bestelling #1042 ontvangen, klaar op zaterdag 9 januari · 18:00–18:15',
        'Te betalen bij afhalen:',
    ],
    [
        MessageKind.OrderConfirmed,
        'Met pakket, korting en punten',
        '[Voorbeeldwinkel] Bestelling #1042 ontvangen, klaar op zaterdag 9 januari · 18:00–18:15',
        'Kortingscode PROEF10',
    ],
    [
        MessageKind.OrderConfirmed,
        'Betaald na het afhaalmoment',
        '[Voorbeeldwinkel] Bestelling #1042 betaald, bel ons voor een nieuw afhaalmoment',
        'Je betaling is binnen, maar je afhaalmoment was toen al voorbij. Bel ons op +31200000000, dan spreken we een nieuw moment af.',
    ],
    [
        MessageKind.OrderConfirmed,
        'Zonder afhaalmoment',
        '[Voorbeeldwinkel] Bestelling #1042 ontvangen, klaar op Nog niet ingepland',
        'Niet vastgelegd',
    ],
    [
        MessageKind.OrderReceivedShort,
        'Gewoon',
        'Je bestelling bij Voorbeeldwinkel is ontvangen!',
        'We hebben je bestelling #1042 ontvangen en verwerken deze nu.',
    ],
    [
        MessageKind.OrderReminder,
        'Gewoon',
        '[Voorbeeldwinkel] Vandaag 18:00–18:15 → bestelling #1042 ophalen',
        'We laten het je weten zodra je bestelling klaarstaat.',
    ],
    [
        MessageKind.OrderReady,
        'Gewoon',
        '[Voorbeeldwinkel] Bestelling #1042 klaar om op te halen',
        'Goed nieuws: je bestelling staat klaar om opgehaald te worden.',
    ],
    [
        MessageKind.OrderFinished,
        'Gewoon',
        '[Voorbeeldwinkel] Je bestelling #1042 is nu afgerond',
        'We hebben je bestelling verwerkt.',
    ],
    [
        MessageKind.OrderDetails,
        'Gewoon',
        'Details voor bestelling #1042 op Voorbeeldwinkel',
        'Hier zijn de details van je bestelling van 9 januari 2027:',
    ],
    [
        MessageKind.OrderNote,
        'Gewoon',
        'Er is een opmerking toegevoegd aan je bestelling Voorbeeldwinkel',
        'We maken je pizza zonder ui.',
    ],
] as const;

const present = (state: OrderState) => ({
    now: new Date('2027-01-09T15:00:00.000Z'),
    order: { pickupStartsAt: new Date('2027-01-09T17:00:00.000Z'), state },
});

describe('mails from received to picked up', () => {
    it.each(ROWS)('%s, %s', async (kind, name, subject, words) => {
        const mail = await writtenMail(kind, name);
        expect(mail.subject).toBe(subject);
        expect(mail.text.toLowerCase()).toContain(words.toLowerCase());
        expect(mail.text).toContain('+31200001042');
    });

    it('greets without a name when there is none', async () => {
        const mail = await writtenMail(
            MessageKind.OrderReady,
            'Zonder voornaam',
        );
        expect(mail.text).toContain('Hallo,');
    });

    it.each([
        [MessageKind.OrderConfirmed, OrderState.Received, true],
        [MessageKind.OrderConfirmed, OrderState.Cancelled, false],
        [MessageKind.OrderReady, OrderState.Ready, true],
        [MessageKind.OrderReady, OrderState.PickedUp, false],
        [MessageKind.OrderReminder, OrderState.Preparing, true],
        [MessageKind.OrderReminder, OrderState.Cancelled, false],
        [MessageKind.OrderFinished, OrderState.PickedUp, true],
        [MessageKind.OrderFinished, OrderState.Ready, false],
        [MessageKind.OrderDetails, OrderState.PickedUp, true],
        [MessageKind.OrderNote, OrderState.Cancelled, true],
    ])('%s for an order that is %s: %s', (kind, state, isUseful) => {
        expect(
            MESSAGES.find(kind).isStillUseful(
                sampleValues(kind),
                present(state),
            ),
        ).toBe(isUseful);
    });
});
