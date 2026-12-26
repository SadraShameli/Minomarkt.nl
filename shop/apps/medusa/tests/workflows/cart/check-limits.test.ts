import { describe, expect, it } from 'vitest';

import {
    checkLimits,
    type LimitedLine,
} from '../../../src/workflows/cart/check-limits.ts';

const LIMITS = { maxItems: 100, maxPerDish: 20, maxWeightKg: 50 };

function line(
    dishId: string,
    pieces: number,
    changes: Partial<LimitedLine> = {},
): LimitedLine {
    return {
        dishId,
        name: dishId,
        onePerOrder: false,
        pieces,
        weightGrams: null,
        ...changes,
    };
}

const twenty = (...dishIds: string[]) => dishIds.map((id) => line(id, 20));

describe('the limits of an order', () => {
    it('allow exactly the maximum', () => {
        const lines = twenty('a', 'b', 'c', 'd', 'e');
        expect(checkLimits(lines, LIMITS)).toEqual([]);
    });

    it('count every piece', () => {
        const lines = [...twenty('a', 'b', 'c', 'd', 'e'), line('f', 1)];
        expect(checkLimits(lines, LIMITS)).toEqual([
            { code: 'too_many_items', values: { maximum: 100 } },
        ]);
    });

    it('count a dish on all its lines together, also in a package', () => {
        const lines = [line('tea', 19), line('tea', 2)];
        expect(checkLimits(lines, LIMITS)).toEqual([
            {
                code: 'too_many_of_dish',
                values: { dish: { id: 'tea', name: 'tea' }, maximum: 20 },
            },
        ]);
    });

    it('allow a dish once when only one may be in an order', () => {
        const single = { onePerOrder: true };
        expect(checkLimits([line('feast', 1, single)], LIMITS)).toEqual([]);
        expect(checkLimits([line('feast', 2, single)], LIMITS)).toEqual([
            {
                code: 'too_many_of_dish',
                values: { dish: { id: 'feast', name: 'feast' }, maximum: 1 },
            },
        ]);
    });

    it('weigh the dishes that have a weight', () => {
        const heavy = { weightGrams: 10_000 };
        expect(checkLimits([line('a', 5, heavy)], LIMITS)).toEqual([]);
        expect(
            checkLimits([line('a', 6, heavy), line('b', 1)], LIMITS),
        ).toEqual([{ code: 'too_heavy', values: { maximumKg: 50 } }]);
    });

    it('are all named at once', () => {
        const codes = checkLimits(
            [line('a', 101, { weightGrams: 1000 })],
            LIMITS,
        ).map(({ code }) => code);
        expect(codes).toEqual([
            'too_many_items',
            'too_heavy',
            'too_many_of_dish',
        ]);
    });
});
