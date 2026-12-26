import { describe, expect, it } from 'vitest';

import { type Figures, findDifferences } from '../../../infra/restore/compare.ts';

const ORDERS = 'medusa: rows of public."order"';
const NEWEST = 'medusa: newest order';
const SUM = 'medusa: sum of amount_row';
const PAGES = 'payload: rows of public.pages';

const before: Figures = { [ORDERS]: 10, [NEWEST]: 1_000, [SUM]: 5_000, [PAGES]: 4 };
const after: Figures = { [ORDERS]: 12, [NEWEST]: 1_200, [SUM]: 4_500, [PAGES]: 4 };

describe('findDifferences', () => {
    it('finds none in an equal copy', () => {
        expect(findDifferences(before, before, before)).toEqual([]);
    });

    it('accepts what lies between both readings of the live database', () => {
        const restored = { [ORDERS]: 11, [NEWEST]: 1_100, [SUM]: 4_700, [PAGES]: 4 };
        expect(findDifferences(before, after, restored)).toEqual([]);
        expect(findDifferences(before, after, before)).toEqual([]);
        expect(findDifferences(before, after, after)).toEqual([]);
    });

    it.each([
        [ORDERS, 9],
        [ORDERS, 13],
        [NEWEST, 999],
        [SUM, 5_001],
        [SUM, 4_499],
        [PAGES, 3],
    ])('names %s when the copy holds %s', (name, figure) => {
        expect(findDifferences(before, after, { ...before, [name]: figure })).toEqual([name]);
    });

    it('names a table that is missing in the copy', () => {
        const { [PAGES]: _, ...restored } = before;
        expect(findDifferences(before, after, restored)).toEqual([PAGES]);
    });

    it('names a table that only the copy has', () => {
        const restored = { ...before, 'payload: rows of public.invented': 0 };
        expect(findDifferences(before, after, restored)).toEqual([
            'payload: rows of public.invented',
        ]);
    });

    it('accepts a table that was made between both readings, with and without it', () => {
        const made = { ...after, 'payload: rows of public.made': 0 };
        expect(findDifferences(before, made, before)).toEqual([]);
        expect(findDifferences(before, made, { ...before, 'payload: rows of public.made': 0 })).toEqual(
            [],
        );
    });

    it('gives every difference in a fixed order', () => {
        expect(findDifferences(before, after, { [NEWEST]: 1_000, [SUM]: 0 })).toEqual([
            ORDERS,
            SUM,
            PAGES,
        ]);
    });
});
