import { amountText } from '@minomarkt/shared/amounts';
import { describe, expect, it } from 'vitest';

import {
    dayText,
    momentText,
    pickupText,
    preorderDayText,
    startText,
} from '~/lib/dutch';

const FIXED_SPACE = '\u00A0';

describe('Dutch amounts and moments', () => {
    it.each([
        [0, '0,00'],
        [5, '0,05'],
        [123_456, '1.234,56'],
    ])('writes %i cents', (cents, text) => {
        expect(amountText(cents)).toBe(`€${FIXED_SPACE}${text}`);
    });

    it.each([
        ['2027-01-10T11:00:00.000Z', 'zondag 10 januari om 12:00'],
        ['2027-07-09T22:30:00.000Z', 'zaterdag 10 juli om 00:30'],
    ])('writes %s on the clock of the shop', (moment, text) => {
        expect(momentText(moment)).toBe(text);
    });

    it('writes a pickup time', () => {
        expect(
            pickupText({ day: '2027-01-09', end: '18:15', start: '18:00' }),
        ).toBe('zaterdag 9 januari, 18:00 - 18:15');
    });

    it('writes the first pickup time and the day of a preorder', () => {
        const day = '2027-01-09';
        expect(startText({ day, end: '18:15', start: '18:00' })).toBe(
            'zaterdag 9 januari · 18:00',
        );
        expect(preorderDayText(day)).toBe('zaterdag 9 januari');
    });

    it('writes the day in the shop', () => {
        expect(dayText('2027-01-09T23:30:00.000Z')).toBe('10 januari');
    });
});
