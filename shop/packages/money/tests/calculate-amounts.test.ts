import { Amounts } from '@minomarkt/shared/shapes/amounts';
import { describe, expect, it } from 'vitest';

import {
    type AmountsInput,
    calculateAmounts,
} from '../src/calculate-amounts.ts';
import { sumColumns, sumPerRate } from '../src/columns.ts';
import { sum } from '../src/divide.ts';
import {
    amountOff,
    cart,
    firstPackage,
    order,
    percentOff,
    pointsOff,
    randomCart,
    RULES,
    secondPackage,
} from './examples.ts';
import { makeRandom, times } from './random.ts';

function inShort(input: AmountsInput) {
    const { lines, rates, total } = calculateAmounts(input);
    return {
        net: lines.map(({ netCents }) => netCents),
        vat: rates.map(({ vatCents }) => vatCents),
        total: total.netCents,
    };
}

describe('lines, choices and VAT', () => {
    it('counts VAT per line and not over the sum', () => {
        const amounts = calculateAmounts(
            cart([order('fries'), order('fries', 1, { lineId: 'note' })]),
        );
        expect(amounts.lines.map(({ vatCents }) => vatCents)).toEqual([27, 27]);
        expect(amounts.total.vatCents).toBe(54);
    });

    it('adds the prices of the choices to every piece', () => {
        const choices = [{ priceCents: 75 }, { priceCents: 100 }];
        const amounts = calculateAmounts(
            cart([order('grill', 2, { choices })]),
        );
        expect(amounts.total.grossCents).toBe(2840);
        expect(amounts.goodsCents).toBe(2840);
    });

    it('keeps a dish without a price in its place', () => {
        expect(
            inShort(
                cart([order('gift'), order('soup')], {
                    discountsAsAdded: [amountOff(100)],
                }),
            ),
        ).toEqual({ net: [0, 450], vat: [37], total: 450 });
    });
});

describe('discounts together', () => {
    it('takes points and amounts in the order of adding', () => {
        const choices = [{ priceCents: 35 }];
        const lines = [
            order('wine'),
            order('beer'),
            order('toast', 1, { choices }),
        ];
        const perOrder = (discountsAsAdded: AmountsInput['discountsAsAdded']) =>
            inShort(cart(lines, { discountsAsAdded }));

        expect(perOrder([pointsOff(100), amountOff(1000)])).toEqual({
            net: [1334, 0, 265],
            vat: [22, 232],
            total: 1599,
        });
        expect(perOrder([amountOff(1000), pointsOff(100)])).toEqual({
            net: [1333, 0, 266],
            vat: [22, 231],
            total: 1599,
        });
    });

    it('takes a package last, on the basic prices', () => {
        const { lines, copy } = firstPackage();
        const amounts = calculateAmounts(
            cart(lines, {
                packages: [copy],
                discountsAsAdded: [percentOff(1000, lines), pointsOff(50)],
            }),
        );
        expect(
            amounts.lines.map(({ netCents, vatCents }) => [netCents, vatCents]),
        ).toEqual([
            [932, 77],
            [574, 47],
            [348, 29],
        ]);
        expect(amounts.total).toMatchObject({
            grossCents: 2630,
            packageCents: 263,
            couponCents: 263,
            pointsCents: 250,
            netCents: 1854,
            vatCents: 153,
        });
        expect(amounts.packages).toEqual([{ key: 'p1', savingCents: 263 }]);
        expect(amounts.pointsSpent).toBe(50);
        expect(amounts.pointsEarned).toBe(18);
    });

    it('gives no saving for a package with a dish missing', () => {
        const { lines, copy } = firstPackage();
        const amounts = calculateAmounts(
            cart(lines.slice(1), { packages: [copy] }),
        );
        expect(amounts.total.packageCents).toBe(0);
        expect(amounts.packages).toEqual([{ key: 'p1', savingCents: 0 }]);
    });

    it('leaves no VAT below zero when cents go to another rate', () => {
        const { lines, copy } = secondPackage();
        expect(
            inShort(
                cart(lines, {
                    packages: [copy],
                    discountsAsAdded: [amountOff(450)],
                }),
            ),
        ).toEqual({ net: [120, 0], vat: [10, 0], total: 120 });
    });

    it('stops at zero, with the package that was really taken', () => {
        const { lines, copy } = secondPackage();
        const amounts = calculateAmounts(
            cart(lines, {
                packages: [copy],
                discountsAsAdded: [amountOff(1000)],
            }),
        );
        expect(amounts.total.netCents).toBe(0);
        expect(amounts.packages).toEqual([{ key: 'p2', savingCents: 470 }]);
        expect(amounts.total.vatCents).toBe(0);
    });

    it('refuses a line whose package is not given', () => {
        expect(() => calculateAmounts(cart(firstPackage().lines))).toThrow(
            RangeError,
        );
    });
});

describe('deposit', () => {
    const beers = [order('beer', 6, { depositCents: 15 })];
    const tenPercent = [percentOff(1000, beers)];

    it('leaves it out when it is off', () => {
        const amounts = calculateAmounts(cart(beers));
        expect(amounts.depositCents).toBe(0);
        expect(amounts.lines).toHaveLength(1);
    });

    it('stands apart, without VAT, discount or points', () => {
        const amounts = calculateAmounts(
            cart(beers, {
                depositMode: 'separate',
                discountsAsAdded: tenPercent,
            }),
        );
        expect(amounts.lines[1]).toMatchObject({
            lineId: 'beer',
            part: 'deposit',
            vatRate: 0,
            netCents: 90,
            vatCents: 0,
        });
        expect(amounts.total.netCents).toBe(2088);
        expect(amounts.goodsCents).toBe(2220);
        expect(amounts.pointsEarned).toBe(19);
    });

    it('stays part of the price when it is included', () => {
        const amounts = calculateAmounts(
            cart(beers, {
                depositMode: 'included',
                discountsAsAdded: tenPercent,
            }),
        );
        expect(amounts.total.netCents).toBe(1998);
        expect(amounts.total.vatCents).toBe(347);
        expect(amounts.depositCents).toBe(90);
        expect(amounts.pointsEarned).toBe(19);
    });

    it('is not counted for the maximum of points', () => {
        const amounts = calculateAmounts(
            cart(beers, {
                depositMode: 'separate',
                discountsAsAdded: [pointsOff(100)],
                points: {
                    ...RULES,
                    maximum: { kind: 'percent', percentHundredths: 2000 },
                },
            }),
        );
        expect(amounts.total.pointsCents).toBe(444);
        expect(amounts.pointsSpent).toBe(89);
        expect(amounts.total.netCents).toBe(1866);
    });
});

describe('any cart', () => {
    it('has lines, rates and a total that agree', () => {
        const random = makeRandom(16);
        for (const _ of times(3_000, () => null)) {
            const amounts = calculateAmounts(randomCart(random));

            expect(Amounts.safeParse(amounts).success).toBe(true);
            expect(sumPerRate(amounts.lines)).toEqual(amounts.rates);
            expect(sumColumns(amounts.rates)).toEqual(amounts.total);
            expect(sum(amounts.coupons.map(({ cents }) => cents))).toBe(
                amounts.total.couponCents,
            );
            expect(
                sum(amounts.packages.map(({ savingCents }) => savingCents)),
            ).toBe(amounts.total.packageCents);
            for (const line of amounts.lines) {
                expect(line.netCents).toBeGreaterThanOrEqual(0);
                expect(line.vatCents).toBeGreaterThanOrEqual(0);
                expect(line.vatCents).toBeLessThanOrEqual(line.netCents);
                expect(sum(line.coupons.map(({ cents }) => cents))).toBe(
                    line.couponCents,
                );
            }
        }
    });
});
