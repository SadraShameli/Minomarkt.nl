import { describe, expect, it, vi } from 'vitest';

import {
    isStillFree,
    timeAt,
    timeForDay,
} from '~/features/checkout/fresh-times';

import { EXAMPLE_PICKUP, TODAY, TOMORROW } from './example-pickup';

vi.mock('~/features/cart', () => ({ useCart: vi.fn() }));
vi.mock('~/features/checkout/ask-checkout', () => ({
    askCheckoutNow: vi.fn(),
}));

const { days } = EXAMPLE_PICKUP;
const FIRST = { day: TODAY, end: '18:30', start: '18:15' };
const LATER = { day: TODAY, end: '18:45', start: '18:30' };

describe('times of a cart', () => {
    it('knows whether a chosen time is still free', () => {
        expect(isStillFree(days, FIRST)).toBe(true);
        expect(
            isStillFree(days, { day: TODAY, end: '18:15', start: '18:00' }),
        ).toBe(false);
        expect(isStillFree(days, { ...FIRST, day: '2027-01-15' })).toBe(false);
        expect(isStillFree([], FIRST)).toBe(false);
    });

    it('gives no full time', () => {
        expect(timeAt(days, TODAY, '18:00')).toBeNull();
        expect(timeAt(days, TODAY, '18:15')).toEqual(FIRST);
    });

    it('keeps the time when another day has it', () => {
        expect(timeForDay(days, TOMORROW, LATER)).toEqual({
            ...LATER,
            day: TOMORROW,
        });
    });

    it('takes the first free time when the other day does not have it', () => {
        const first = { day: TOMORROW, end: '18:15', start: '18:00' };
        expect(timeForDay(days, TOMORROW, FIRST)).toEqual(first);
        expect(timeForDay(days, TOMORROW, null)).toEqual(first);
        expect(timeForDay(days, '2027-01-15', FIRST)).toBeNull();
    });
});
