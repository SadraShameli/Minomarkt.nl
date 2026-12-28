import { expect, it } from 'vitest';

import { nextMoment } from '~/workflows/menu/next-moment';

const NOW = new Date('2027-01-05T12:00:00.000Z');
const PAST = new Date('2027-01-05T11:59:59.999Z');
const SOON = new Date('2027-01-05T12:00:01.000Z');
const LATER = new Date('2027-01-07T17:00:00.000Z');

type Stored = Parameters<typeof nextMoment>[0];

const NOTHING = {
    choices: [],
    details: [],
    dishChoices: [],
    priceRows: new Map(),
    prices: new Map(),
};

function next(stored: object): Date | null {
    return nextMoment({ ...NOTHING, ...stored } as unknown as Stored, NOW);
}

function offered(from: Date | null, to: Date | null): object {
    return { prices: new Map([['variant', { offers: [{ from, to }] }]]) };
}

function priced(valid_from: Date, valid_to: Date | null): object {
    return { priceRows: new Map([['variant', [{ valid_from, valid_to }]]]) };
}

const dish = { off_until: null, order_until: null, preorder_day: null };

it.each([
    ['an offer that starts', offered(SOON, LATER), SOON],
    ['an offer that ends', offered(PAST, SOON), SOON],
    ['a price that starts', priced(SOON, null), SOON],
    ['a price that ends', priced(PAST, SOON), SOON],
    ['a dish that is off', { details: [{ ...dish, off_until: SOON }] }, SOON],
    ['a choice that is off', { choices: [{ off_until: SOON }] }, SOON],
    ['a choice of a dish', { dishChoices: [{ off_until: SOON }] }, SOON],
    [
        'the last moment of a preorder, also when it is now',
        {
            details: [
                { ...dish, order_until: NOW, preorder_day: '2027-01-09' },
            ],
        },
        NOW,
    ],
    [
        'the end of the pickup day',
        {
            details: [
                { ...dish, order_until: LATER, preorder_day: '2027-01-05' },
            ],
        },
        new Date('2027-01-05T23:00:00.000Z'),
    ],
    ['the first of all', { ...offered(LATER, null), ...priced(SOON, null) }, SOON],
    ['nothing any more', { ...offered(null, PAST), details: [dish] }, null],
])('is %s', (_, stored, expected) => {
    expect(next(stored)).toEqual(expected);
});
