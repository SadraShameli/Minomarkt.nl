import type { PackagePrice } from '@minomarkt/shared/shapes/catalogue';
import { PriceRule } from '@minomarkt/shared/values/catalogue';
import { describe, expect, it } from 'vitest';

import { problemOfCopy } from '../../../src/workflows/cart/package-on-menu.ts';

const ITEMS = [
    { dishId: 'toast', pieces: 1 },
    { dishId: 'soup', pieces: 2 },
];

const ON_MENU = {
    id: 'pack_1',
    items: ITEMS.toReversed(),
    name: 'Voorbeeld',
    price: { discountCents: 200, rule: PriceRule.FixedDiscount },
};

function orderedFor(price: PackagePrice) {
    return { items: ITEMS, packageId: 'pack_1', price };
}

const ORDERED = orderedFor({
    discountCents: 200,
    rule: PriceRule.FixedDiscount,
});

describe('a package in the cart', () => {
    it('has no problem with the same dishes in any order', () => {
        expect(problemOfCopy(ORDERED, [ON_MENU])).toBeNull();
    });

    it('keeps its place when another rule gives the saving', () => {
        expect(
            problemOfCopy(ORDERED, [
                {
                    ...ON_MENU,
                    price: { percentHundredths: 1000, rule: PriceRule.Percent },
                },
            ]),
        ).toBeNull();
    });

    it('is gone when it left the menu', () => {
        expect(problemOfCopy(ORDERED, [])?.code).toBe('package_gone');
        expect(
            problemOfCopy(ORDERED, [{ ...ON_MENU, id: 'pack_2' }])?.code,
        ).toBe('package_gone');
    });

    it('is named when it lost a dish or its price rule', () => {
        const problem = {
            code: 'package_incomplete',
            values: { package: { id: 'pack_1', name: 'Voorbeeld' } },
        };
        expect(
            problemOfCopy(ORDERED, [
                { ...ON_MENU, items: ITEMS.slice(1) },
            ]),
        ).toEqual(problem);
        expect(
            problemOfCopy(ORDERED, [
                { ...ON_MENU, price: { rule: PriceRule.Sum } },
            ]),
        ).toEqual(problem);
    });

    it('never had a saving to lose without a price rule', () => {
        expect(
            problemOfCopy(orderedFor({ rule: PriceRule.Sum }), [
                { ...ON_MENU, price: { rule: PriceRule.Sum } },
            ]),
        ).toBeNull();
    });
});
