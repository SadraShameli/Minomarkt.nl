import { describe, expect, it } from 'vitest';

import {
    firstDayOfBooks,
    startOfBooks,
} from '../../../../src/workflows/running/clean-up/periods.ts';

describe('the 7 years of the books', () => {
    it('count from the end of the year', () => {
        const lastMoment = new Date('2026-12-31T22:59:59.999Z');
        const newYear = new Date('2026-12-31T23:00:00.000Z');
        expect(firstDayOfBooks(lastMoment)).toBe('2019-01-01');
        expect(firstDayOfBooks(newYear)).toBe('2020-01-01');
    });

    it('start at midnight in the shop', () => {
        expect(startOfBooks(new Date('2027-06-01T12:00:00.000Z'))).toEqual(
            new Date('2019-12-31T23:00:00.000Z'),
        );
    });
});
