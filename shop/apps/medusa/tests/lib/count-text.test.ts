import { describe, expect, it } from 'vitest';

import { ordersText, pointsText } from '../../src/lib/count-text.ts';

describe('a number with its word', () => {
    it('knows one, more and below zero', () => {
        expect([1, 0, 2].map(ordersText)).toEqual([
            '1 bestelling',
            '0 bestellingen',
            '2 bestellingen',
        ]);
        expect([1, -1, 50].map(pointsText)).toEqual([
            '1 punt',
            '-1 punt',
            '50 punten',
        ]);
    });
});
