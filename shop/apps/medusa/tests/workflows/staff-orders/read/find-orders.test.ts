import { describe, expect, it } from 'vitest';

import {
    OrderQuestion,
    phoneDigitsOf,
} from '../../../../src/workflows/staff-orders/read/find-orders.ts';

describe('phoneDigitsOf', () => {
    it.each([
        ['06 1234 5678', '612345678'],
        ['+31 (0)6-12345678', '612345678'],
        ['0031612345678', '612345678'],
        ['5678', '5678'],
        ['06', null],
        ['Anna 12345', null],
    ])('%s', (text, digits) => {
        expect(phoneDigitsOf(text)).toBe(digits);
    });
});

describe('OrderQuestion', () => {
    it('reads the texts of an address', () => {
        expect(
            OrderQuestion.parse({ page: '3', words: '  soep ' }),
        ).toMatchObject({ page: 3, payState: null, words: 'soep' });
    });

    it.each([
        { page: '0' },
        { pickupTime: '25:00' },
        { orderedOn: 'gisteren' },
        { state: 'lost' },
    ])('refuses %o', (question) => {
        expect(OrderQuestion.safeParse(question).success).toBe(false);
    });
});
