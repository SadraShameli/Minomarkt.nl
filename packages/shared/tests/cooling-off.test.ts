import { describe, expect, it } from 'vitest';

import { coolingOff, type CoolingOffLine } from '../src/cooling-off.ts';

const drink = (
    name: string,
    packaged: boolean | null = null,
): CoolingOffLine => ({ name, packaged, categoryKinds: ['drinks'] });

const dish = (
    name: string,
    packaged: boolean | null = null,
): CoolingOffLine => ({ name, packaged, categoryKinds: ['pizza'] });

describe('coolingOff', () => {
    it.each([
        ['a drink', 'yes', drink('Cola', true), 'all'],
        ['a drink', 'no', drink('Verse munt', false), 'none'],
        ['a drink', 'empty', drink('Cola'), 'all'],
        ['a dish', 'yes', dish('Baklava', true), 'all'],
        ['a dish', 'no', dish('Pizza', false), 'none'],
        ['a dish', 'empty', dish('Pizza'), 'none'],
    ])('knows %s with packaged %s', (_kind, _packaged, line, answer) => {
        expect(coolingOff([line])).toEqual({ answer, dishes: [] });
    });

    it('names only the sealed dishes of a mixed cart, each once', () => {
        expect(
            coolingOff([
                dish('Pizza'),
                drink('Cola'),
                drink('Verse munt', false),
                dish('Baklava', true),
                drink('Cola'),
            ]),
        ).toEqual({ answer: 'part', dishes: ['Cola', 'Baklava'] });
    });

    it('knows a drink that also stands in another category', () => {
        expect(
            coolingOff([
                {
                    name: 'Cola',
                    packaged: null,
                    categoryKinds: [null, 'drinks'],
                },
            ]).answer,
        ).toBe('all');
    });

    it('calls a dish without a kind fresh', () => {
        expect(
            coolingOff([{ name: 'Soep', packaged: null, categoryKinds: [] }])
                .answer,
        ).toBe('none');
    });

    it('answers none for an empty cart', () => {
        expect(coolingOff([])).toEqual({ answer: 'none', dishes: [] });
    });
});
