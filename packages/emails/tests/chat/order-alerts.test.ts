import { CHAT_MESSAGES } from '@minomarkt/emails/registry';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import { chatSamples } from './samples.ts';
import { writtenAlert } from './written.ts';

const OUTCOMES = [
    [
        AlertKind.LatePayment,
        'Moment is vol',
        'Maak de bestelling toch, of bel de klant voor een andere tijd.',
    ],
    [
        AlertKind.LatePayment,
        'Moment is voorbij',
        'Bel de klant voor een nieuwe tijd.',
    ],
    [
        AlertKind.PaidOnlineAfterAll,
        'Contante bestelling online betaald',
        'Laat de klant niet nog een keer betalen, ook niet als er contant op de bon staat.',
    ],
    [
        AlertKind.PaymentSentBack,
        'Dubbel betaald',
        'omdat de bestelling al was betaald',
    ],
    [
        AlertKind.PaymentSentBack,
        'Geannuleerde bestelling betaald',
        'omdat de bestelling was geannuleerd',
    ],
    [
        AlertKind.PaymentSentBack,
        'Dubbel betaald',
        'De klant krijgt hierover een e-mail. Je hoeft niets te doen.',
    ],
    [
        AlertKind.PaymentSentBack,
        'Geannuleerde bestelling betaald',
        'De klant krijgt geen bericht. Bel de klant zelf.',
    ],
    [
        AlertKind.PaymentCheck,
        'Betaalpagina',
        'De betaalpagina kon niet worden geopend.',
    ],
    [
        AlertKind.PaymentCheck,
        'Ander bedrag',
        'Er is niets geboekt. Controleer de betaling bij Mollie en bel de klant.',
    ],
    [
        AlertKind.PaymentCheck,
        'Geen antwoord',
        'De afhaaltijd blijft bezet tot er antwoord is.',
    ],
    [AlertKind.RefundFailed, 'Gewoon', 'opnieuw proberen'],
    [
        AlertKind.Chargeback,
        'Teruggehaald',
        'Betaal dit bedrag niet ook nog terug.',
    ],
    [
        AlertKind.Chargeback,
        'Terug van de bank na een annulering',
        'terugbetalen aan de klant',
    ],
    [
        AlertKind.Chargeback,
        'Terug van de bank voor een gerecht dat weg is',
        'voor een gerecht dat intussen van de bestelling is gehaald',
    ],
    [
        AlertKind.OutsideRefund,
        'Terugbetaald bij Mollie',
        'Betaal dit bedrag niet nog een keer terug.',
    ],
] as const;

const SAMPLES = new Set(OUTCOMES.map(([kind, name]) => `${kind} ${name}`));

describe('alerts about money', () => {
    it.each(OUTCOMES)('%s, %s: says what to do', (kind, name, words) => {
        const { buttons, text } = writtenAlert(kind, name);
        expect(text).toContain(words);
        expect(text).toContain('#1042');
        expect(buttons[0]).toEqual({
            content: '2:s:oc:1042:',
            text: 'Bekijk bestelling',
        });
    });

    it('have one text of their own per outcome', () => {
        const texts = OUTCOMES.map(
            ([kind, name]) => writtenAlert(kind, name).text,
        );
        expect(new Set(texts).size).toBe(SAMPLES.size);
    });

    it('covers every sample of a payment', () => {
        const kinds = new Set(OUTCOMES.map(([kind]) => kind));
        const samples = [...kinds].flatMap((kind) => chatSamples[kind] ?? []);
        expect(samples).toHaveLength(SAMPLES.size);
    });

    it('offer another time only for a payment that came too late', () => {
        const { buttons } = writtenAlert(AlertKind.LatePayment);
        expect(buttons[1]).toEqual({
            content: '2:s:pt:1042:',
            text: 'Afhaaltijd verzetten…',
        });
    });

    it('says that a refused refund holds up the cancel', () => {
        const { text } = writtenAlert(AlertKind.RefundFailed);
        expect(text).toContain('€28,30 is niet terugbetaald.');
        expect(text).toContain('‘Annulering aangevraagd’');
    });
});

describe('a payment that failed', () => {
    it('names the amount and until when the customer can pay', () => {
        const { text } = writtenAlert(AlertKind.OrderFailed);
        expect(text).toContain('De betaling van €28,30 is mislukt.');
        expect(text).toContain('nog betalen tot 9 januari 2027 · 12:20');
        expect(text).toContain('Je hoeft nog niets te maken.');
    });

    it('never says that the time is free, because the hold still runs', () => {
        const { text } = writtenAlert(AlertKind.OrderFailed);
        expect(text).toContain('blijft de afhaaltijd bezet');
        expect(text).not.toMatch(/\bvrij|vrijgegeven|geannuleerd/);
    });

    it('uses the chat sound setting while payment is still due', () => {
        const alert = CHAT_MESSAGES.find(AlertKind.OrderFailed);
        const whileIt = (state: OrderState) =>
            alert.isStillUseful(
                chatSamples[AlertKind.OrderFailed]?.[0]?.values,
                {
                    now: new Date('2027-01-09T11:10:00.000Z'),
                    order: { pickupStartsAt: null, state },
                },
            );
        expect(alert.isSilent).toBe(false);
        expect(whileIt(OrderState.WaitingForPayment)).toBe(true);
        expect(whileIt(OrderState.Received)).toBe(false);
        expect(whileIt(OrderState.PaymentExpired)).toBe(false);
    });
});
