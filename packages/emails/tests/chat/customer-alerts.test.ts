import { CHAT_MESSAGES } from '@minomarkt/emails/registry';
import { MessagesSettings } from '@minomarkt/shared/settings/messages';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { PointsKind } from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import { shop } from '../shop.ts';
import { writtenAlert } from './written.ts';

const CUSTOMER = { content: '2:s:cu:cus_voorbeeld:', text: 'Bekijk klant' };

describe('alerts about customers', () => {
    it('gives the phone number of the customer to call', () => {
        const { buttons, text } = writtenAlert(AlertKind.SmsFailed);
        expect(text).toContain('Bel de klant van bestelling #1042');
        expect(text).toContain('‘Klaar om op te halen’');
        expect(text).toContain('De sms is geweigerd.');
        expect(text).toContain('+31200001042');
        expect(buttons[0]?.content).toBe('2:s:oc:1042:');
    });

    it.each([
        [AlertKind.PointsFailed, '‘Punten bijschrijven’ is niet gelukt'],
        [AlertKind.PointsSkipped, 'is overgeslagen'],
        [AlertKind.PointsShort, 'nodig 120 punten, beschikbaar 80 punten'],
        [AlertKind.PointsNegative, 'staat op -40 punten na bestelling #1042'],
    ])('%s has its own text', (kind, words) => {
        expect(writtenAlert(kind).text).toContain(words);
    });

    it.each([
        [AlertKind.AccountNew, 'heeft een account gemaakt'],
        [AlertKind.OptOutFailed, 'Haal het adres bij Brevo zelf van de lijst.'],
        [AlertKind.EmailByHand, 'Zet oud@example.test zelf terug'],
        [AlertKind.PointsNegative, 'corrigeer het saldo'],
    ])('%s leads to the customer', (kind, words) => {
        const { buttons, text } = writtenAlert(kind);
        expect(text).toContain(words);
        expect(buttons[0]).toEqual(CUSTOMER);
    });

    it('leads to the customer when no order was booked', () => {
        const { buttons, text } = CHAT_MESSAGES.find(
            AlertKind.PointsFailed,
        ).write(
            { booking: PointsKind.Expired, customerId: 'cus_voorbeeld' },
            shop,
        );
        expect(text).toContain('Een klant');
        expect(JSON.stringify(buttons)).toContain('cus_voorbeeld');
    });

    it('asks nobody to do an opt-out by hand that is still tried', () => {
        const { text } = CHAT_MESSAGES.find(AlertKind.OptOutFailed).write(
            {
                customerId: 'cus_voorbeeld',
                email: 'noor@example.test',
                isGivenUp: false,
            },
            shop,
        );
        expect(text).toContain('blijft het proberen');
        expect(text).not.toContain('van de lijst');
    });

    it('leads to the dashboard for an address without an account', () => {
        const { buttons } = CHAT_MESSAGES.find(AlertKind.OptOutFailed).write(
            { customerId: null, email: 'noor@example.test', isGivenUp: true },
            shop,
        );
        expect(buttons.flat()).toEqual([
            {
                text: 'Bekijk klant',
                url: 'https://dashboard.example.test/klantgegevens',
            },
        ]);
    });

    it.each([
        AlertKind.AccountNew,
        AlertKind.EmailByHand,
        AlertKind.OptOutFailed,
        AlertKind.PointsNegative,
        AlertKind.SmsFailed,
    ])('%s is protected, so its personal data goes after 90 days', (kind) => {
        expect(CHAT_MESSAGES.find(kind).isProtected).toBe(true);
    });

    it('names no address when a staff member signs in with another', () => {
        const { text } = writtenAlert(AlertKind.StaffEmailChanged);
        expect(text).toContain('Een medewerker logt vanaf nu in');
        expect(text).not.toContain('@');
    });

    it('tells of a new account only after the owner switched it on', () => {
        const { chatAlerts } = MessagesSettings.parse({});
        expect(chatAlerts[AlertKind.AccountNew]).toBe(false);
    });
});
