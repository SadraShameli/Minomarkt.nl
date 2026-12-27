import { describe, expect, it } from 'vitest';

import { readPairId, stateOfSwitch } from '~/workflows/catalogue/availability';
import { nextMidnight } from '~/workflows/catalogue/set-availability';

describe('the next Dutch midnight', () => {
    it.each([
        ['in winter', '2027-01-09T12:00:00Z', '2027-01-09T23:00:00.000Z'],
        ['just after one', '2027-01-08T23:01:00Z', '2027-01-09T23:00:00.000Z'],
        [
            'when the clock goes forward',
            '2027-03-28T10:00:00Z',
            '2027-03-28T22:00:00.000Z',
        ],
        [
            'when the clock goes back',
            '2027-10-31T10:00:00Z',
            '2027-10-31T23:00:00.000Z',
        ],
        [
            'before a new year',
            '2027-12-31T20:00:00Z',
            '2027-12-31T23:00:00.000Z',
        ],
    ])('%s', (_name, now, midnight) => {
        expect(nextMidnight(new Date(now)).toISOString()).toBe(midnight);
    });
});

describe('the state of a switch', () => {
    it.each([
        [true, null, 'on'],
        [null, null, 'on'],
        [false, null, 'off'],
        [false, new Date(), 'off_until_tomorrow'],
    ])('of %s until %s is %s', (available, off_until, state) => {
        expect(stateOfSwitch({ available, off_until })).toBe(state);
    });
});

describe('a choice at one dish', () => {
    it('is named by both numbers', () => {
        expect(readPairId('prod_1:choice_1')).toEqual({
            choiceId: 'choice_1',
            dishId: 'prod_1',
        });
        expect(readPairId('prod_1')).toBeNull();
    });
});
