import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { describe, expect, it } from 'vitest';

import { writtenAlert } from './written.ts';

const SETTINGS = 'https://dashboard.example.test/settings/winkel';

describe('alerts about the bot, the keys and messages', () => {
    it.each([
        [AlertKind.BotRemoved, 'Voeg de bot opnieuw toe'],
        [AlertKind.BotBlocked, 'Hef de blokkade op in Telegram.'],
        [AlertKind.BotPromoted, 'De onderwerpen worden nu gemaakt.'],
        [AlertKind.ChatRenumbered, 'je hoeft niets te doen'],
    ])('%s leads to the settings of Telegram', (kind, words) => {
        const { buttons, text } = writtenAlert(kind);
        expect(text).toContain(words);
        expect(buttons).toEqual([
            { content: `${SETTINGS}/telegram`, text: 'Open instellingen' },
        ]);
    });

    it.each([
        ['Ontbreekt', 'iDEAL bij €25,00'],
        ['Onbekend', 'Betaalmethoden niet te controleren'],
        ['Hersteld', 'Betaalmethoden weer beschikbaar'],
    ])('reports availability changes in Dutch (%s)', (sample, expected) => {
        const { text } = writtenAlert(AlertKind.PaymentAvailability, sample);
        expect(text).toContain(expected);
    });

    it('names the service of a key, never a key', () => {
        const { buttons, text } = writtenAlert(AlertKind.KeysUnreadable);
        expect(text).toContain('Mollie (betalen) werkt niet');
        expect(buttons[0]?.content).toBe(`${SETTINGS}/keys`);
    });

    it('names the message that keeps failing', () => {
        const { buttons, text } = writtenAlert(AlertKind.MessageFailed);
        expect(text).toContain('Afhaalbevestiging');
        expect(text).toContain('bestelling #1042');
        expect(buttons[0]?.content).toBe(
            'https://dashboard.example.test/settings/status',
        );
    });
});
