import { BookingState } from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import {
    countBusiest,
    isHeld,
    laterEnd,
    type TimeSpan,
} from '../../../src/modules/pickup/count.ts';

function span(start: string, end: string): TimeSpan {
    return {
        startsAt: new Date(`2027-01-09T${start}:00.000Z`),
        endsAt: new Date(`2027-01-09T${end}:00.000Z`),
    };
}

const WANTED = span('12:00', '12:30');
const NOW = new Date('2027-01-09T12:00:00.000Z');
const BEFORE = new Date('2027-01-09T11:59:59.999Z');
const AFTER = new Date('2027-01-09T12:00:00.001Z');

describe('countBusiest', () => {
    it.each<[string, TimeSpan[], number]>([
        ['nothing', [], 0],
        ['the same time twice', [WANTED, WANTED], 2],
        [
            'times that only touch it',
            [span('11:30', '12:00'), span('12:30', '13:00')],
            0,
        ],
        [
            'two that follow each other as one',
            [span('11:45', '12:15'), span('12:15', '12:45')],
            1,
        ],
        [
            'two that overlap inside it as two',
            [span('11:45', '12:20'), span('12:15', '12:45')],
            2,
        ],
        [
            'two that overlap only before it as one',
            [span('11:00', '12:10'), span('11:00', '11:50')],
            1,
        ],
        ['a longer one around it', [span('11:00', '14:00')], 1],
        [
            'the busiest moment, not the sum',
            [
                span('12:00', '12:10'),
                span('12:10', '12:20'),
                span('12:10', '12:30'),
                span('12:20', '12:30'),
            ],
            2,
        ],
    ])('counts %s', (_, bookings, expected) => {
        expect(countBusiest(WANTED, bookings)).toBe(expected);
        expect(countBusiest(WANTED, bookings.toReversed())).toBe(expected);
    });
});

describe('isHeld', () => {
    it.each([
        [BookingState.Active, null, true],
        [BookingState.Active, AFTER, true],
        [BookingState.Active, NOW, false],
        [BookingState.Active, BEFORE, false],
        [BookingState.Freed, null, false],
        [BookingState.Freed, AFTER, false],
    ])('answers for %s until %s: %s', (state, hold_until, expected) => {
        expect(isHeld({ state, hold_until }, NOW)).toBe(expected);
    });
});

describe('laterEnd', () => {
    it('never makes a hold shorter and keeps one for good', () => {
        expect(laterEnd(BEFORE, AFTER)).toBe(AFTER);
        expect(laterEnd(AFTER, BEFORE)).toBe(AFTER);
        expect(laterEnd(null, AFTER)).toBeNull();
        expect(laterEnd(BEFORE, null)).toBeNull();
    });
});
