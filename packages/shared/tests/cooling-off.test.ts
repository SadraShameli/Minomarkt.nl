import { describe, expect, it } from 'vitest';

import { coolingOff, type CoolingOffLine } from '../src/cooling-off.ts';

const drink = (packaged: boolean | null = null): CoolingOffLine => ({
    categoryKinds: ['drinks'],
    packaged,
});

const dish = (packaged: boolean | null = null): CoolingOffLine => ({
    categoryKinds: ['pizza'],
    packaged,
});

describe('coolingOff', () => {
    it.each([
        ['a drink', 'yes', drink(true), 'all'],
        ['a drink', 'no', drink(false), 'none'],
        ['a drink', 'empty', drink(), 'all'],
        ['a dish', 'yes', dish(true), 'all'],
        ['a dish', 'no', dish(false), 'none'],
        ['a dish', 'empty', dish(), 'none'],
    ])('knows %s with packaged %s', (_kind, _packaged, line, answer) => {
        expect(coolingOff([line])).toBe(answer);
    });

    it('knows an order with fresh and sealed dishes', () => {
        expect(coolingOff([dish(), drink(), dish(true)])).toBe('part');
    });

    it('knows a drink that also stands in another category', () => {
        expect(
            coolingOff([{ categoryKinds: [null, 'drinks'], packaged: null }]),
        ).toBe('all');
    });

    it('calls a dish without a kind fresh', () => {
        expect(coolingOff([{ categoryKinds: [], packaged: null }])).toBe(
            'none',
        );
    });

    it('answers none for an empty cart', () => {
        expect(coolingOff([])).toBe('none');
    });
});
