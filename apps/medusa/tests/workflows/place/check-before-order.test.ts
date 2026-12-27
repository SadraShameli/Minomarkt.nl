import type { TotalChange } from '@minomarkt/shared/shapes/amounts';
import { describe, expect, it } from 'vitest';

import { readProblem } from '~/lib/problem';
import {
    changesBetween,
    requireDetails,
    type ShownCart,
} from '~/workflows/place/check-before-order';

const SOUP = {
    id: 'line_soup',
    name: 'Soep',
    pieces: 2,
    pieceCents: 600,
    choicesCents: 50,
};

function cartWith(changes: Partial<ShownCart> = {}): ShownCart {
    return { lines: [SOUP], discounts: [], ...changes };
}

function problemOf(address: Record<string, string>, email: string | null) {
    try {
        requireDetails({
            email,
            shipping_address: {
                first_name: 'Anna',
                last_name: '',
                phone: '0612345678',
                ...address,
            },
        });
    } catch (error) {
        return readProblem(error);
    }
    return null;
}

describe('what changed in a cart', () => {
    it('is nothing when everything costs the same', () => {
        expect(changesBetween(cartWith(), cartWith(), [])).toEqual([]);
    });

    it.each([
        ['price', { pieceCents: 700 }, 1400],
        ['choice', { pieceCents: 650, choicesCents: 100 }, 1300],
    ])('names another %s of the whole line', (change, line, newCents) => {
        const after = cartWith({ lines: [{ ...SOUP, ...line }] });
        expect(changesBetween(cartWith(), after, [])).toEqual([
            {
                subject: 'line',
                id: SOUP.id,
                name: 'Soep',
                change,
                oldCents: 1200,
                newCents,
            },
        ]);
    });

    it('names a line that is gone, and discounts', () => {
        const before = cartWith({
            discounts: [
                { name: 'TIEN', cents: 120 },
                { name: 'Punten', cents: 200 },
            ],
        });
        const after = cartWith({
            lines: [],
            discounts: [{ name: 'Punten', cents: 150 }],
        });
        expect(
            changesBetween(before, after, []).map(({ change, id }) => [
                id,
                change,
            ]),
        ).toEqual([
            [SOUP.id, 'gone'],
            ['TIEN', 'gone'],
            ['Punten', 'discount'],
        ]);
    });

    it('leaves out what the customer agreed with already', () => {
        const after = cartWith({ lines: [{ ...SOUP, pieceCents: 700 }] });
        const agreed: TotalChange[] = changesBetween(cartWith(), after, []);
        const later = cartWith({
            lines: [{ ...SOUP, pieceCents: 700 }],
            discounts: [{ name: 'TIEN', cents: 100 }],
        });
        expect(
            changesBetween(cartWith(), later, agreed).map(({ id }) => id),
        ).toEqual(['TIEN']);
    });
});

describe('the details of who orders', () => {
    it('need a first name and a phone number, and no email address', () => {
        expect(problemOf({}, null)).toBeNull();
        expect(problemOf({ first_name: ' ', phone: '' }, null)).toEqual({
            code: 'details_missing',
            values: {
                fields: [
                    { field: 'firstName', fault: 'required' },
                    { field: 'phone', fault: 'required' },
                ],
            },
        });
    });

    it('may not be too long', () => {
        expect(problemOf({ last_name: 'a'.repeat(101) }, null)).toEqual({
            code: 'details_missing',
            values: {
                fields: [
                    { field: 'lastName', fault: 'too_long', maximum: 100 },
                ],
            },
        });
    });

    it('are refused with an address or number that cannot be right', () => {
        expect(problemOf({}, 'geen-adres')?.code).toBe('invalid_email');
        expect(problemOf({ phone: '12' }, null)?.code).toBe('invalid_phone');
    });
});
