import { describe, expect, it } from 'vitest';

import {
    type CartStay,
    endOfCart,
    laterEndOfCart,
} from '../../../src/workflows/cart/cart-end.ts';

const DAYS = { cartDays: 2, cartDaysAccount: 7 };
const NOW = new Date('2027-01-09T12:00:00.000Z');
const GUEST: CartStay = {
    hasAccount: false,
    keptUntil: null,
    touchedAt: NOW,
};

describe('the end of a cart', () => {
    it.each([
        [false, '2027-01-11T12:00:00.000Z'],
        [true, '2027-01-16T12:00:00.000Z'],
    ])('counts the days of the setting, with account %s', (...row) => {
        const [hasAccount, end] = row;
        expect(laterEndOfCart({ ...GUEST, hasAccount }, DAYS, NOW)).toBe(end);
        expect(endOfCart({ ...GUEST, hasAccount }, DAYS)).toEqual(
            new Date(end),
        );
    });

    it('never comes earlier than what a cookie was promised', () => {
        const keptUntil = '2027-01-14T12:00:00.000Z';
        const promised = { ...GUEST, keptUntil };
        const fewer = { cartDays: 1, cartDaysAccount: 1 };
        expect(laterEndOfCart(promised, fewer, NOW)).toBe(keptUntil);
        expect(endOfCart(promised, fewer)).toEqual(new Date(keptUntil));
    });
});
