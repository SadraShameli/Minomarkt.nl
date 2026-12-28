import { describe, expect, it } from 'vitest';

import { OrderQuestion } from '~/workflows/staff-orders/read/find-orders';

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
