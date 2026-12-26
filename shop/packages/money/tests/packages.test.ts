import type { PackagePrice } from '@minomarkt/shared/shapes/catalogue';
import { describe, expect, it } from 'vitest';

import { divideAmount, sum } from '../src/divide.ts';
import {
    basicPricesInCopy,
    divideSaving,
    type PackageCopy,
    type PackagedLine,
    packageSaving,
    vatOfSaving,
} from '../src/packages.ts';
import { makeRandom, times } from './random.ts';

const packaged = (
    dishId: string,
    dishCents: number,
    pieces = 1,
    packageKey: string | null = 'copy',
): PackagedLine => ({ dishId, dishCents, pieces, packageKey });

const copy: PackageCopy = {
    key: 'copy',
    price: { rule: 'percent', percentHundredths: 1000 },
    items: [
        { dishId: 'grill', pieces: 1 },
        { dishId: 'mint', pieces: 2 },
    ],
};

describe('packageSaving', () => {
    it.each<[string, PackagePrice, number, number]>([
        ['sum', { rule: 'sum' }, 2630, 0],
        ['percent', { rule: 'percent', percentHundredths: 1000 }, 2630, 263],
        ['a half', { rule: 'percent', percentHundredths: 1250 }, 1470, 184],
        [
            'fixed discount',
            { rule: 'fixed_discount', discountCents: 400 },
            2630,
            400,
        ],
        [
            'too large a discount',
            { rule: 'fixed_discount', discountCents: 400 },
            300,
            300,
        ],
        ['fixed price', { rule: 'fixed_price', priceCents: 2250 }, 2630, 380],
        [
            'too high a price',
            { rule: 'fixed_price', priceCents: 3000 },
            2630,
            0,
        ],
    ])('knows %s', (_name, price, dishesCents, saving) => {
        expect(packageSaving(dishesCents, price)).toBe(saving);
    });
});

describe('basicPricesInCopy', () => {
    it('leaves out every line that is not in the copy', () => {
        expect(
            basicPricesInCopy(
                [
                    packaged('grill', 1245),
                    packaged('mint', 295, 2),
                    packaged('grill', 1245, 1, 'other'),
                    packaged('grill', 1245, 1, null),
                ],
                copy,
            ),
        ).toEqual([1245, 590, 0, 0]);
    });

    it('answers nothing when a dish or piece is missing', () => {
        const grill = packaged('grill', 1245);
        expect(basicPricesInCopy([grill], copy)).toBeNull();
        expect(
            basicPricesInCopy([grill, packaged('mint', 295)], copy),
        ).toBeNull();
    });

    it('counts no more pieces than the package has', () => {
        expect(
            basicPricesInCopy(
                [packaged('grill', 1245), packaged('mint', 295, 5)],
                copy,
            ),
        ).toEqual([1245, 590]);
    });
});

describe('divideSaving', () => {
    it('gives equal rests to the first line', () => {
        const prices = [1245, 1245, 333];
        expect(
            divideSaving(282, divideAmount(282, prices), prices, [
                true,
                true,
                true,
            ]).taken,
        ).toEqual([125, 124, 33]);
    });

    it('moves what does not fit to the copy first, then outside', () => {
        expect(
            divideSaving(
                300,
                [150, 150, 0],
                [50, 200, 500],
                [true, true, false],
            ),
        ).toEqual({ planned: [150, 150, 0], taken: [50, 200, 50] });
    });

    it('never takes more than there is', () => {
        const random = makeRandom(15);
        for (const _ of times(1_000, () => null)) {
            const size = random(1, 6);
            const inCopy = times(size, (i) => i === 0 || random(0, 1) === 0);
            const basic = inCopy.map((yes) => (yes ? random(1, 2_000) : 0));
            const left = times(size, () => random(0, 2_000));
            const saving = random(1, sum(basic));
            const { taken } = divideSaving(
                saving,
                divideAmount(saving, basic),
                left,
                inCopy,
            );

            expect(sum(taken)).toBe(Math.min(saving, sum(left)));
            taken.forEach((cents, index) => {
                expect(cents).toBeGreaterThanOrEqual(0);
                expect(cents).toBeLessThanOrEqual(left[index] ?? 0);
            });
        }
    });
});

describe('vatOfSaving', () => {
    const prices = [1100, 370];
    const rates = [900, 2100];

    it('counts on the exact share when nothing moves', () => {
        const divided = divideSaving(
            184,
            divideAmount(184, prices),
            prices,
            [true, true],
        );
        expect([...vatOfSaving(184, prices, divided, rates)]).toEqual([
            [900, 11],
            [2100, 8],
        ]);
    });

    it('counts on the cents taken when they move to another rate', () => {
        const divided = divideSaving(
            900,
            divideAmount(900, prices),
            [800, 220],
            [true, true],
        );
        expect(divided.taken).toEqual([680, 220]);
        expect([...vatOfSaving(900, prices, divided, rates)]).toEqual([
            [900, 56],
            [2100, 38],
        ]);
    });
});
