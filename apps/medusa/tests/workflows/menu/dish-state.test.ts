import { DishAvailability } from '@minomarkt/shared/values/catalogue';
import { expect, it } from 'vitest';

import {
    availabilityOf,
    availableNow,
    preorderOf,
} from '~/workflows/menu/dish-state';

const NOW = new Date('2027-01-05T12:00:00.000Z');
const OPEN = preorderOf('2027-01-09', new Date('2027-01-07T17:00:00.000Z'));
const CLOSED = preorderOf('2027-01-09', new Date('2027-01-04T17:00:00.000Z'));
const LATE = preorderOf('2027-01-04', new Date('2027-01-07T17:00:00.000Z'));

const {
    Available,
    NoPrice,
    PreorderClosed,
    PreorderFull,
    PreorderOpen,
    SoldOut,
} = DishAvailability;

it.each([
    [Available, { isOff: false, preorder: null, priceCents: 900 }],
    [SoldOut, { isOff: true, preorder: null, priceCents: 900 }],
    [NoPrice, { isOff: false, preorder: null, priceCents: null }],
    [PreorderOpen, { isOff: false, preorder: OPEN, priceCents: 900 }],
    [PreorderFull, { isOff: true, preorder: OPEN, priceCents: 900 }],
    [PreorderClosed, { isOff: true, preorder: CLOSED, priceCents: 900 }],
    [PreorderClosed, { isOff: false, preorder: LATE, priceCents: 900 }],
])('is %s', (expected, state) => {
    expect(availabilityOf(state, NOW)).toBe(expected);
});

it.each([
    ['off for good', null, false],
    ['off until later', new Date(NOW.getTime() + 1), false],
    ['off until this moment', NOW, null],
])('%s', (_, off_until, expected) => {
    expect(availableNow({ available: false, off_until }, null, NOW)).toBe(
        expected,
    );
    expect(availableNow({ available: true, off_until }, null, NOW)).toBe(true);
});

it('ends at the start of the pickup day without an own end', () => {
    expect(preorderOf('2027-01-09', null)?.orderUntil).toBe(
        '2027-01-08T23:00:00.000Z',
    );
});
