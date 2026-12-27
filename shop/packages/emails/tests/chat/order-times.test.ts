import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import {
    delayButtons,
    nextStepButtons,
} from '@minomarkt/emails/chat/order-buttons';
import { dueText } from '@minomarkt/emails/lib/alert-texts';
import { writtenAlert } from './written.ts';

const PICKUP = { day: '2027-01-09', end: '17:15', start: '17:00' };
const START = Date.parse('2027-01-09T16:00:00.000Z') / 1000;

describe('the alert before a pickup', () => {
    it('says what to do and offers the next step', () => {
        const { buttons, text } = writtenAlert(AlertKind.OrderDue);
        expect(text).toContain('Maak bestelling #1042 klaar');
        expect(text).toContain('De klant kan over 60 minuten afhalen.');
        expect(text).toContain('⏰');
        expect(text).toContain('Afhalen 9 jan 2027 18:00–18:15');
        expect(buttons.map(({ content }) => content)).toEqual([
            '2:a:os:1042.received.preparing:',
            '2:s:oc:1042:',
        ]);
    });

    it('counts one minute as one', () => {
        const { paragraphs } = dueText({
            alert: AlertKind.OrderDue,
            minutes: 1,
            number: '1042',
            orderId: 'order_invented',
            pickup: PICKUP,
            state: OrderState.Received,
            toCollectCents: 0,
        });
        expect(paragraphs).toEqual(['De klant kan over 1 minuut afhalen.']);
    });
});

describe('the alert after a pickup time', () => {
    it('offers more time while the order is made', () => {
        const { buttons, text } = writtenAlert(
            AlertKind.OrderOverdue,
            'Nog niet klaar',
        );
        expect(text).toContain('De bestelling is nog niet klaar.');
        expect(buttons.map(({ text: name }) => name)).toEqual([
            '🛍️ Klaar voor afhalen',
            '⏱️ 15 min later',
            'Bekijk bestelling',
        ]);
    });

    it('offers no more time once the order is ready', () => {
        const { buttons, text } = writtenAlert(
            AlertKind.OrderOverdue,
            'Klant is te laat',
        );
        expect(text).toContain('de klant is 10 minuten te laat');
        expect(text).toMatch(/Nog te ontvangen: €\s13,70, contant/);
        expect(buttons.map(({ text: name }) => name)).toEqual([
            '✅ Opgehaald',
            'Bekijk bestelling',
        ]);
    });
});

describe('the buttons of an order', () => {
    it('carry the state and the time that were seen', () => {
        const order = {
            number: '1042',
            pickup: PICKUP,
            state: OrderState.Preparing,
        };
        expect(nextStepButtons(order)).toMatchObject([
            { data: '2:a:os:1042.preparing.ready:' },
        ]);
        expect(delayButtons(order)).toMatchObject([
            { data: `2:a:od:1042.${START}:` },
        ]);
    });

    it.each([OrderState.Cancelled, OrderState.PickedUp])(
        'are not there for %s',
        (state) => {
            const order = { number: '1042', pickup: PICKUP, state };
            expect(nextStepButtons(order)).toEqual([]);
            expect(delayButtons(order)).toEqual([]);
        },
    );
});
