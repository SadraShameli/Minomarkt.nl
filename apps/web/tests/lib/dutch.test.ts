import { amountText } from '@minomarkt/shared/amounts';
import { describe, expect, it } from 'vitest';

import { dayAndTimeText, pickupText, startText } from '~/lib/dutch';

describe('Dutch amounts and moments', () => {
    it.each([
        [0, '0,00'],
        [5, '0,05'],
        [123_456, '1.234,56'],
    ])('writes %i cents', (cents, text) => {
        expect(amountText(cents)).toBe(`€${text}`);
    });

    it.each([
        ['2027-01-10T11:00:00.000Z', 'zondag 10 januari om 12:00'],
        ['2027-07-09T22:30:00.000Z', 'zaterdag 10 juli om 00:30'],
    ])('writes %s on the clock of the shop', (moment, text) => {
        expect(dayAndTimeText(moment)).toBe(text);
    });

    it('writes a pickup time', () => {
        expect(
            pickupText({ day: '2027-01-09', end: '18:15', start: '18:00' }),
        ).toBe('zaterdag 9 januari, 18:00–18:15');
    });

    it('writes a pickup time in the language of the visitor', () => {
        const time = { day: '2027-01-09', end: '18:15', start: '18:00' };
        expect(pickupText(time, 'de')).toBe('Samstag, 9. Januar, 18:00–18:15');
        expect(pickupText(time, 'ar')).toContain('\u206618:00–18:15\u2069');
    });

    it('writes the first pickup time', () => {
        expect(
            startText({ day: '2027-01-09', end: '18:15', start: '18:00' }),
        ).toBe('zaterdag 9 januari · 18:00');
    });
});
